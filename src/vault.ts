import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { Account } from './account.js';
import { credentialCache } from './cache.js';
import type { Entry } from './catalogue.js';
import { SecretUnavailable } from './errors.js';

export type { Account };

/** Format 3 is a tenant's key that a `RemoteKeys` wrapped: `ciphertext` is what it answered, and `iv` and `authTag` are empty. */
export type Sealed = { ciphertext: string; iv: string; authTag: string; kekVersion: number; dekVersion: number; format: 1 | 2 | 3 };
/** A tenant's key as it is kept. While it is being changed, `previous` is the one before it, which some secrets may still be sealed with. */
export type TenantKey = Sealed & { madeAt?: string; previous?: Sealed };
/** Keys that never leave where they are, as in a KMS, which is asked to wrap and unwrap each tenant's key. `tenantId` has to be bound to what is wrapped. */
export type RemoteKeys = {
  wrap(version: number, key: Uint8Array, tenantId: string): Promise<Uint8Array>;
  unwrap(version: number, wrapped: Uint8Array, tenantId: string): Promise<Uint8Array>;
};
export type KeySource = { current: number; writeFormat: 1 | 2; get(version: number): Promise<Uint8Array>; remote?: RemoteKeys };
export interface SecretStore {
  read(connectionId: string): Promise<{ tenantId: string; sealed: Sealed; version: number } | null>;
  replace(connectionId: string, sealed: Sealed, expected: number, reconnect?: { unverified: boolean }): Promise<boolean>;
}
export interface TenantKeyStore {
  read(tenantId: string): Promise<{ wrapped: TenantKey; version: number } | null>;
  insert(tenantId: string, wrapped: TenantKey): Promise<{ wrapped: TenantKey; version: number }>;
  replace(tenantId: string, wrapped: TenantKey, expected: number): Promise<boolean>;
  list?(): Promise<readonly string[]>;
}
export type ConnectionStatus = 'active' | 'needs_reauth';
export type Connection = {
  id: string; tenantId: string; ownerId: string; provider: string; kind: Entry['auth'][number]['kind'];
  account: Account | null; values: Readonly<Record<string, unknown>>;
  unverified?: boolean;
  status?: ConnectionStatus;
  lastError?: string | null;
  lastRefreshedAt?: string | null;
};
export type NewConnection = Omit<Connection, 'status' | 'lastError' | 'lastRefreshedAt'> & { accountKey: string | null; sealed: Sealed };
export interface Connections extends SecretStore {
  insert(row: NewConnection): Promise<{ id: string; version: number }>;
  get(id: string): Promise<Connection | null>;
  list(tenantId: string, ownerId: string): Promise<readonly Connection[]>;
  withAccount?(provider: string, accountId: string): Promise<readonly Connection[]>;
  // The sealed secret of the connection's own webhook address. `write` answers false where there is no such connection, or one is kept already and `replace` is false.
  webhook?: { read(id: string): Promise<Sealed | null>; write(id: string, sealed: Sealed, replace: boolean): Promise<boolean> };
  // Puts `to` where the connection's secret, or that of its webhook address, is exactly `from`, and answers whether it was. Nothing else changes, the version included.
  reseal?(id: string, from: Sealed, to: Sealed): Promise<boolean>;
  // Everyone's, or those of one tenant, in the order of their ids, from the one after `after` on.
  all?(after: string | null, limit: number, tenantId?: string): Promise<readonly Connection[]>;
  // Enforce guard atomically; refresh bumps version without changing authorizedAt.
  remove(id: string, tenantId: string, ownerId: string, guard?: { expectedVersion?: number; authorizedBy?: number }): Promise<boolean>;
  setStatus?(id: string, status: ConnectionStatus, error: string | null, expected?: number): Promise<boolean>;
}
export type ConnectionStore = { connections: Connections; tenantKeys: TenantKeyStore };
export type Vault = {
  seal(tenantId: string, connectionId: string, value: unknown): Promise<Sealed>;
  open(tenantId: string, connectionId: string, sealed: Sealed): Promise<unknown>;
  rewrapTenantKey(tenantId: string): Promise<boolean>;
  rewrapAllTenantKeys(): Promise<{ rotated: number; skipped: number; conflicts: number }>;
  /** @internal Gives the tenant a new key, and keeps the one before it, where the one it has was made before this time. */
  beginRotation(tenantId: string, madeBefore: number): Promise<'started' | 'running' | 'current'>;
  /** @internal The same secret sealed with the tenant's newest key, or null where it is already. */
  renewed(tenantId: string, connectionId: string, sealed: Sealed): Promise<Sealed | null>;
  /** @internal Forgets the key before the newest, where that was made before this time. */
  endRotation(tenantId: string, madeBefore: number): Promise<boolean>;
};

type Dek = { bytes: Buffer; wrapped: TenantKey; previous?: Buffer };
const base64 = (value: string) => Buffer.from(value, 'base64');

/** @internal */
export function encrypt(key: Uint8Array, text: string, aad: string, metadata: Pick<Sealed, 'kekVersion' | 'dekVersion' | 'format'>): Sealed {
  try {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    if (metadata.format === 2) cipher.setAAD(Buffer.from(aad));
    return {
      ...metadata, iv: iv.toString('base64'),
      ciphertext: Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    };
  } catch { throw new SecretUnavailable(); }
}

/** @internal */
export function decrypt(key: Uint8Array, sealed: Sealed, aad: string): string {
  try {
    if (![1, 2].includes(sealed.format)) throw new SecretUnavailable();
    const [iv, tag] = [base64(sealed.iv), base64(sealed.authTag)];
    if (iv.length !== 12 || tag.length !== 16) throw new SecretUnavailable();
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    if (sealed.format === 2) decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(base64(sealed.ciphertext)), decipher.final()]).toString('utf8');
  } catch { throw new SecretUnavailable(); }
}

function versionOf(text: string): number {
  if (!/^[1-9]\d*$/u.test(text) || !Number.isSafeInteger(Number(text))) throw new TypeError('key_version_invalid');
  return Number(text);
}

export function keySource(keys: Readonly<Record<number, string | Uint8Array | undefined>>): KeySource {
  const known = new Map<number, Uint8Array>();
  for (const [version, key] of Object.entries(keys)) {
    const number = versionOf(version);
    if (key === undefined) continue;
    const bytes = typeof key === 'string' ? base64(key) : key instanceof Uint8Array ? Buffer.from(key) : null;
    if (bytes?.length !== 32 || (typeof key === 'string' && bytes.toString('base64') !== key)) throw new TypeError(`key_invalid: ${version}`);
    known.set(number, bytes);
  }
  if (known.size === 0) throw new TypeError('keys_missing');
  return { current: Math.max(...known.keys()), writeFormat: 2, get(version) {
    const key = known.get(version);
    return key ? Promise.resolve(new Uint8Array(key)) : Promise.reject(new SecretUnavailable());
  } };
}

/**
 * Keys in a KMS or another service that wraps and unwraps, and never gives the key itself. `versions` are the keys' own names there, and the highest is used for what is
 * new. `local` has the keys your app held itself before, for what they wrapped until it is wrapped anew.
 */
export function remoteKeys({ versions, wrap, unwrap, local }: { versions: Readonly<Record<number, string>>;
  wrap: (key: Uint8Array, name: string, tenantId: string) => Promise<Uint8Array>; unwrap: (wrapped: Uint8Array, name: string, tenantId: string) => Promise<Uint8Array>; local?: KeySource }): KeySource {
  const names = new Map(Object.entries(versions).map(([version, name]) => [versionOf(version), name]));
  if (names.size === 0) throw new TypeError('keys_missing');
  for (const [version, name] of names) if (name === '') throw new TypeError(`key_invalid: ${String(version)}`);
  const current = Math.max(...names.keys());
  // A version is one key: with a local one of the same number, a tenant's key could not say which it was wrapped with.
  if (local && local.current >= Math.min(...names.keys())) throw new TypeError('key_version_invalid');
  const nameOf = (version: number) => { const name = names.get(version); if (name === undefined) throw new SecretUnavailable(); return name; };
  return { current, writeFormat: 2, get: version => (local ? local.get(version) : Promise.reject(new SecretUnavailable())),
    remote: { wrap: async (version, key, tenantId) => wrap(key, nameOf(version), tenantId), unwrap: async (version, wrapped, tenantId) => unwrap(wrapped, nameOf(version), tenantId) } };
}

export function createVault({ tenantKeys, keys }: { tenantKeys: TenantKeyStore; keys: KeySource }): Vault {
  const cache = credentialCache<Dek>();

  const format = keys.remote ? 3 : keys.writeFormat;
  async function unwrap(tenantId: string, { kekVersion, format: kept, ...wrapped }: Sealed): Promise<Buffer> {
    // An error of the service says nothing of the key, and is passed on as it is: it may be over in a moment.
    const bytes = kept === 3 ? Buffer.from(await (keys.remote?.unwrap(kekVersion, base64(wrapped.ciphertext), tenantId) ?? Promise.reject(new SecretUnavailable())))
      : base64(decrypt(await keys.get(kekVersion), { ...wrapped, kekVersion, format: kept }, tenantId));
    if (bytes.length !== 32) throw new SecretUnavailable();
    return bytes;
  }
  async function wrap(tenantId: string, bytes: Buffer, dekVersion: number): Promise<Sealed> {
    const about = { kekVersion: keys.current, dekVersion };
    if (keys.remote) return { ...about, format: 3, iv: '', authTag: '', ciphertext: Buffer.from(await keys.remote.wrap(keys.current, bytes, tenantId)).toString('base64') };
    return encrypt(await keys.get(keys.current), bytes.toString('base64'), tenantId, { ...about, format: keys.writeFormat });
  }
  const isCurrent = ({ previous, ...key }: TenantKey): boolean => key.kekVersion === keys.current && key.format === format && (!previous || isCurrent(previous));

  // To open, the key a process knows is good enough. To seal, it is looked up each time: a tenant that was erased and is back has another one, and what is sealed
  // with a key that is gone never opens again.
  async function load(tenantId: string, create: boolean): Promise<Dek> {
    const cached = cache.get(tenantId);
    if (cached && !create) return cached;
    let row = await tenantKeys.read(tenantId);
    if (cached && row && isDeepStrictEqual(row.wrapped, cached.wrapped)) return cached;
    if (!row && create) {
      row = await tenantKeys.insert(tenantId, { ...await wrap(tenantId, randomBytes(32), 1), madeAt: new Date().toISOString() });
    }
    if (!row) throw new SecretUnavailable();
    const dek: Dek = { bytes: await unwrap(tenantId, row.wrapped), wrapped: row.wrapped };
    cache.set(tenantId, dek);
    return dek;
  }

  // The key a secret was sealed with: the tenant's newest, or while that is being changed the one before it.
  async function keyFor(tenantId: string, { dekVersion }: Sealed): Promise<Buffer> {
    const held = async (dek: Dek) => (dek.wrapped.dekVersion === dekVersion ? dek.bytes
      : dek.wrapped.previous?.dekVersion === dekVersion ? dek.previous ??= await unwrap(tenantId, dek.wrapped.previous) : undefined);
    const known = await held(await load(tenantId, false));
    if (known) return known;
    cache.delete(tenantId);
    const found = await held(await load(tenantId, false));
    if (!found) throw new SecretUnavailable();
    return found;
  }

  async function rewrapTenantKey(tenantId: string): Promise<boolean> {
    const row = await tenantKeys.read(tenantId);
    if (!row) throw new SecretUnavailable();
    const { previous } = row.wrapped;
    if (isCurrent(row.wrapped)) return false;
    const anew = async (kept: Sealed) => wrap(tenantId, await unwrap(tenantId, kept), kept.dekVersion);
    const wrote = await tenantKeys.replace(tenantId, { ...row.wrapped, ...await anew(row.wrapped), ...previous && { previous: await anew(previous) } }, row.version);
    cache.delete(tenantId);
    return wrote;
  }

  // The new key is put beside the one in use first, and read back: a store that loses it there would lose the key in use in the next step, and with it every secret of
  // the tenant. One that loses the date would not keep that key for long enough. A run that ended between the two steps is gone on with, here or in another process.
  async function beginRotation(tenantId: string, madeBefore: number): Promise<'started' | 'running' | 'current'> {
    const row = await tenantKeys.read(tenantId);
    if (!row) throw new SecretUnavailable();
    // A key from before there was a date is an old one.
    const { previous, madeAt = new Date(0).toISOString(), ...old } = row.wrapped;
    if (previous && previous.dekVersion < old.dekVersion) return 'running';
    if (!previous && Date.parse(madeAt) >= madeBefore) return 'current';
    const next = previous ?? await wrap(tenantId, randomBytes(32), old.dekVersion + 1);
    if (!await tenantKeys.replace(tenantId, { ...old, madeAt, previous: next }, row.version)) return 'running';
    const kept = await tenantKeys.read(tenantId);
    if (kept?.wrapped.dekVersion !== old.dekVersion) return 'running';
    // As the store has them now: both may have been wrapped anew meanwhile.
    const { previous: beside, madeAt: date, ...inUse } = kept.wrapped;
    if (date !== madeAt || beside?.dekVersion !== next.dekVersion) throw new TypeError('store_previous_key_lost');
    await unwrap(tenantId, beside);
    const started = await tenantKeys.replace(tenantId, { ...beside, madeAt: new Date().toISOString(), previous: inUse }, kept.version);
    cache.delete(tenantId);
    return started ? 'started' : 'running';
  }

  const sealWith = (dek: Dek, tenantId: string, connectionId: string, text: string) => encrypt(dek.bytes, text, `${tenantId}:${connectionId}`,
    { kekVersion: dek.wrapped.kekVersion, dekVersion: dek.wrapped.dekVersion, format: keys.writeFormat });

  return {
    async seal(tenantId, connectionId, value) {
      const dek = await load(tenantId, true);
      let text: string;
      try { text = JSON.stringify(value); } catch { throw new SecretUnavailable(); }
      return sealWith(dek, tenantId, connectionId, text);
    },
    async open(tenantId, connectionId, sealed) {
      const read = async () => JSON.parse(decrypt(await keyFor(tenantId, sealed), sealed, `${tenantId}:${connectionId}`)) as unknown;
      const known = cache.get(tenantId);
      try { return await read(); } catch (error) {
        if (!(error instanceof SecretUnavailable || error instanceof SyntaxError)) throw error;
        // Once more with the key as it is stored now: that of a tenant that was erased and is back has the number of the one this process knows.
        cache.delete(tenantId);
        if (!known) throw new SecretUnavailable();
        try { return await read(); } catch (again) { throw again instanceof SyntaxError ? new SecretUnavailable() : again; }
      }
    },
    beginRotation,
    async renewed(tenantId, connectionId, sealed) {
      const text = decrypt(await keyFor(tenantId, sealed), sealed, `${tenantId}:${connectionId}`), dek = await load(tenantId, false);
      return dek.wrapped.dekVersion === sealed.dekVersion ? null : sealWith(dek, tenantId, connectionId, text);
    },
    async endRotation(tenantId, madeBefore) {
      const row = await tenantKeys.read(tenantId);
      if (!row) return false;
      const kept = { ...row.wrapped };
      if (!kept.previous || kept.previous.dekVersion > kept.dekVersion || kept.madeAt === undefined || Date.parse(kept.madeAt) >= madeBefore) return false;
      delete kept.previous;
      const ended = await tenantKeys.replace(tenantId, kept, row.version);
      cache.delete(tenantId);
      return ended;
    },
    rewrapTenantKey,
    async rewrapAllTenantKeys() {
      if (!tenantKeys.list) throw new TypeError('tenant_key_list_unsupported');
      let rotated = 0, skipped = 0, conflicts = 0;
      for (const tenantId of await tenantKeys.list()) {
        let done = false;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          if (await rewrapTenantKey(tenantId)) { rotated += 1; done = true; break; }
          const latest = await tenantKeys.read(tenantId);
          if (!latest) throw new SecretUnavailable();
          if (isCurrent(latest.wrapped)) { skipped += 1; done = true; break; }
        }
        if (!done) conflicts += 1;
      }
      return { rotated, skipped, conflicts };
    },
  };
}
