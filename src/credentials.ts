import { randomUUID } from 'node:crypto';
import type { Entry } from './catalogue.js';
import { GrantRevoked, RefreshBusy, SecretUnavailable } from './errors.js';
import type { Grant } from './oauth.js';
import { refreshAt } from './token.js';
import type { SecretStore, Vault } from './vault.js';

const REFRESH_REREAD_INTERVAL_MS = 500;
const REFRESH_REREAD_WINDOW_MS = 5000;
const REFRESH_MARGIN_MS = 15 * 60_000;

export type WithLock = <T>(key: string, ttlSeconds: number, work: () => Promise<T>) => Promise<T | 'busy'>;
export type PaceAsk = { holdMs: number } | { maxWaitMs: number };
export interface Keys {
  add(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  get?(key: string): Promise<string | null>;
  take(key: string, value?: string): Promise<string | null>;
  prune?(): Promise<number>;
  pace?(key: string, intervalMs: number, ask?: PaceAsk): Promise<number>;
}

/** @internal */
export async function release(keys: Keys, key: string, token: string): Promise<void> {
  try { await keys.take(key, token); } catch { /* lease expires */ }
}

/** @internal */
export const MAX_PACE_MS = 86_400_000;
/** @internal */
export const paceMs = (ms: number) => Math.min(Math.ceil(ms), MAX_PACE_MS);
/** @internal */
export const paceError = (intervalMs: number, ask?: PaceAsk): TypeError | undefined =>
  [intervalMs, ask === undefined ? intervalMs : 'holdMs' in ask ? ask.holdMs : ask.maxWaitMs].every(ms => Number.isSafeInteger(ms) && ms >= 1 && ms <= MAX_PACE_MS) ? undefined : new TypeError('pace_invalid');

export function lockFrom(keys: Keys): WithLock {
  return async (key, ttlSeconds, work) => {
    const token = randomUUID();
    if (!await keys.add(`lock:${key}`, token, ttlSeconds)) return 'busy';
    try { return await work(); }
    finally { await release(keys, `lock:${key}`, token); }
  };
}

type SecretInput = { connectionId: string; secrets: SecretStore; vault: Vault };

export async function readSecret(input: SecretInput): Promise<{ value: unknown; tenantId: string; version: number }> {
  const row = await input.secrets.read(input.connectionId);
  if (!row) throw new SecretUnavailable();
  return { value: await input.vault.open(row.tenantId, input.connectionId, row.sealed), tenantId: row.tenantId, version: row.version };
}

/** @internal A stored grant, or an error where it is none. */
export function storedGrant(value: unknown): Grant {
  if (typeof value !== 'object' || value === null
    || !('accessToken' in value) || typeof value.accessToken !== 'string' || !value.accessToken
    || !('refreshToken' in value) || !(value.refreshToken === null || (typeof value.refreshToken === 'string' && value.refreshToken.length > 0))
    || !('expiresAt' in value) || !(value.expiresAt === null || typeof value.expiresAt === 'string')) throw new SecretUnavailable();
  return { accessToken: value.accessToken, refreshToken: value.refreshToken, expiresAt: value.expiresAt,
    ...'issuedAt' in value && typeof value.issuedAt === 'number' && Number.isFinite(value.issuedAt) && { issuedAt: value.issuedAt } };
}

type AccessInput = SecretInput & {
  provider: Entry; withLock: WithLock; refresh: (refreshToken: string) => Promise<Grant>; rejected?: string | undefined;
  onRefreshed?: (info: { tenantId: string }) => void;
  onRefreshFailed?: (info: { tenantId: string; version: number; error: unknown; revoked: boolean }) => void | Promise<void>;
};

function access({ accessToken: token, refreshToken, expiresAt, issuedAt }: Grant, version: number) {
  const end = expiresAt === null ? Infinity : Date.parse(expiresAt);
  // A legacy grant has no known lifetime. A grant without a refresh token cannot be renewed early.
  const at = refreshToken === null || issuedAt === undefined ? end : refreshAt(end, issuedAt, REFRESH_MARGIN_MS);
  return { token, version, expiresAt: end, refreshAt: at };
}

export async function accessToken(input: AccessInput): Promise<string> {
  return (await accessGrant(input)).token;
}

/** @internal */
export async function accessGrant(input: AccessInput, rejectedVersion?: number) {
  const usable = (value: ReturnType<typeof access>, at = value.refreshAt) =>
    at > Date.now() && (value.token !== input.rejected || (rejectedVersion !== undefined && value.version !== rejectedVersion));
  const read = async () => {
    const { value, version, tenantId } = await readSecret(input);
    const saved = storedGrant(value);
    return { tenantId, version, refreshToken: saved.refreshToken, access: access(saved, version) };
  };
  const valid = (row: Awaited<ReturnType<typeof read>>) => usable(row.access, row.access.expiresAt);
  const winner = (row: Awaited<ReturnType<typeof read>>) => {
    if (!valid(row)) throw new RefreshBusy();
    return row.access;
  };
  // Another caller may be about to save the grant it got.
  const rereadUntil = async (ready: (row: Awaited<ReturnType<typeof read>>) => boolean) => {
    let row = await read();
    for (let elapsed = 0; !ready(row) && elapsed < REFRESH_REREAD_WINDOW_MS; elapsed += REFRESH_REREAD_INTERVAL_MS) {
      await new Promise<void>(resolve => { setTimeout(resolve, REFRESH_REREAD_INTERVAL_MS); });
      row = await read();
    }
    return row;
  };

  const initial = await read();
  if (usable(initial.access)) return initial.access;
  const leaseSeconds = Math.ceil((input.provider.http.timeoutMs ?? 30_000) / 1000) + 30;
  const result = await input.withLock(`${input.provider.id}:refresh:${input.connectionId}`, leaseSeconds, async () => {
    const latest = await read();
    if (usable(latest.access)) return latest.access;
    if (latest.refreshToken === null) {
      const error = new GrantRevoked();
      await input.onRefreshFailed?.({ tenantId: latest.tenantId, version: latest.version, error, revoked: true });
      throw error;
    }
    let refreshed: Grant;
    try {
      refreshed = await input.refresh(latest.refreshToken);
    } catch (error) {
      if (!(error instanceof GrantRevoked)) {
        await input.onRefreshFailed?.({ tenantId: latest.tenantId, version: latest.version, error, revoked: false });
        throw error;
      }
      const reread = await rereadUntil(row => row.version !== latest.version);
      if (reread.version === latest.version) {
        await input.onRefreshFailed?.({ tenantId: latest.tenantId, version: latest.version, error, revoked: true });
        throw error;
      }
      return winner(reread);
    }
    const sealed = await input.vault.seal(latest.tenantId, input.connectionId, refreshed);
    const save = () => input.secrets.replace(input.connectionId, sealed, latest.version);
    if (await save().catch(save)) {
      input.onRefreshed?.({ tenantId: latest.tenantId });
      // Only the store knows the new version. Read it with the grant it protects.
      return (await read()).access;
    }
    return winner(await read());
  });
  return result === 'busy' ? winner(await rereadUntil(valid)) : result;
}
