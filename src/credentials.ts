import { randomUUID } from 'node:crypto';
import type { Entry } from './catalogue.js';
import { GrantRevoked, RefreshBusy, SecretUnavailable } from './errors.js';
import type { Grant } from './oauth.js';
import type { SecretStore, Vault } from './vault.js';

const REFRESH_REREAD_INTERVAL_MS = 500;
const REFRESH_REREAD_WINDOW_MS = 5000;
const REFRESH_MARGIN_MS = 15 * 60_000;

export type WithLock = <T>(key: string, ttlSeconds: number, work: () => Promise<T>) => Promise<T | 'busy'>;

/** Keys that expire, each claimed once (a lock's lease, a pending connect, a delivery seen); one past its time is
 * absent, judged by the store's own clock, never one the caller sends. A store holds keys up to 512 characters and
 * values up to 8 KiB. The library's keys begin `lock:`, `connect:` or `webhook:`; an app sharing the store keeps its
 * own off those. */
export interface Keys {
  /** Keeps `value` under `key` for `ttlSeconds` unless a live key is there: true when it was kept. `ttlSeconds` is a
   * whole number of seconds, 1 or more; the library passes no other. Of two adds of one key at once, one is kept. */
  add(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  /** Removes `key` and returns its value, or null when it is absent; with `value`, only when the kept value equals it.
   * Of two takes of one key at once, one gets the value. */
  take(key: string, value?: string): Promise<string | null>;
}

/** A lease on `lock:<key>` under a token of this call's own, `'busy'` while another is live; the release removes only
 * that token. Once a lease has run out, another holder can start while the first still works. A failed `add` rejects
 * before the work; a failed release is dropped, keeping the work's outcome, and the lease expires. */
export function lockFrom(keys: Keys): WithLock {
  return async (key, ttlSeconds, work) => {
    const token = randomUUID();
    if (!await keys.add(`lock:${key}`, token, ttlSeconds)) return 'busy';
    try {
      return await work();
    } finally {
      try { await keys.take(`lock:${key}`, token); } catch { /* the lease ends at its time */ }
    }
  };
}

type SecretInput = { connectionId: string; secrets: SecretStore; vault: Vault };

export async function readSecret(input: SecretInput): Promise<{ value: unknown; tenantId: string; version: number }> {
  const row = await input.secrets.read(input.connectionId);
  if (!row) throw new SecretUnavailable();
  return { value: await input.vault.open(row.tenantId, input.connectionId, row.sealed), tenantId: row.tenantId, version: row.version };
}

function grant(value: unknown): Grant {
  if (typeof value !== 'object' || value === null
    || !('accessToken' in value) || typeof value.accessToken !== 'string' || !value.accessToken
    || !('refreshToken' in value) || !(value.refreshToken === null || (typeof value.refreshToken === 'string' && value.refreshToken.length > 0))
    || !('expiresAt' in value) || !(value.expiresAt === null || typeof value.expiresAt === 'string')) throw new SecretUnavailable();
  return { accessToken: value.accessToken, refreshToken: value.refreshToken, expiresAt: value.expiresAt };
}

export async function accessToken(input: SecretInput & {
  provider: Entry; withLock: WithLock; refresh: (refreshToken: string) => Promise<Grant>; rejected?: string | undefined;
}): Promise<string> {
  const usable = (value: Grant, marginMs: number) => value.accessToken !== input.rejected
    && (value.expiresAt === null || Date.parse(value.expiresAt) > Date.now() + marginMs);
  const read = async () => {
    const row = await readSecret(input);
    return { ...row, grant: grant(row.value) };
  };
  const winner = async () => {
    const row = await read();
    if (!usable(row.grant, 0)) throw new RefreshBusy();
    return row.grant.accessToken;
  };

  const initial = await read();
  if (usable(initial.grant, REFRESH_MARGIN_MS)) return initial.grant.accessToken;
  // The lease outlasts the token request (its timeout, never retried) by 30 s for the read, seal and save: a second
  // caller must not spend the same refresh token while the first still waits.
  const leaseSeconds = Math.ceil((input.provider.http.timeoutMs ?? 30_000) / 1000) + 30;
  const result = await input.withLock(`${input.provider.id}:refresh:${input.connectionId}`, leaseSeconds, async () => {
    const latest = await read();
    if (usable(latest.grant, REFRESH_MARGIN_MS)) return latest.grant.accessToken;
    if (latest.grant.refreshToken === null) throw new GrantRevoked();
    let refreshed: Grant;
    try {
      refreshed = await input.refresh(latest.grant.refreshToken);
    } catch (error) {
      if (!(error instanceof GrantRevoked)) throw error;
      let reread = await read();
      // Covers a lock lost to a failover while the winner is still saving.
      for (let elapsed = 0; reread.version === latest.version && elapsed < REFRESH_REREAD_WINDOW_MS; elapsed += REFRESH_REREAD_INTERVAL_MS) {
        await new Promise<void>(resolve => { setTimeout(resolve, REFRESH_REREAD_INTERVAL_MS); });
        reread = await read();
      }
      if (reread.version === latest.version) throw error;
      if (!usable(reread.grant, 0)) throw new RefreshBusy();
      return reread.grant.accessToken;
    }
    const sealed = await input.vault.seal(latest.tenantId, input.connectionId, refreshed);
    // The provider may already have spent the old refresh token: a save that throws gets one more try.
    const save = () => input.secrets.replace(input.connectionId, sealed, latest.version);
    if (await save().catch(save)) return refreshed.accessToken;
    return winner();
  });
  return result === 'busy' ? winner() : result;
}
