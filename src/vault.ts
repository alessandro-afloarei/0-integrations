import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { Account } from './account.js';
import { credentialCache } from './cache.js';
import type { Entry } from './catalogue.js';
import { SecretUnavailable } from './errors.js';

export type { Account };

export type Sealed = { ciphertext: string; iv: string; authTag: string; kekVersion: number; dekVersion: number; format: 1 | 2 };
export type KeySource = { current: number; writeFormat: 1 | 2; get(version: number): Promise<Uint8Array> };
export interface SecretStore {
  read(connectionId: string): Promise<{ tenantId: string; sealed: Sealed; version: number } | null>;
  replace(connectionId: string, sealed: Sealed, expected: number, reconnect?: { unverified: boolean }): Promise<boolean>;
}
export interface TenantKeyStore {
  read(tenantId: string): Promise<{ wrapped: Sealed; version: number } | null>;
  insert(tenantId: string, wrapped: Sealed): Promise<{ wrapped: Sealed; version: number }>;
  replace(tenantId: string, wrapped: Sealed, expected: number): Promise<boolean>;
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
  // Everyone's, in the order of their ids, from the one after `after` on.
  all?(after: string | null, limit: number): Promise<readonly Connection[]>;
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
};

type Dek = { bytes: Buffer; wrapped: Sealed };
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

export function keySource(keys: Readonly<Record<number, string | Uint8Array | undefined>>): KeySource {
  const known = new Map<number, Uint8Array>();
  for (const [version, key] of Object.entries(keys)) {
    if (!/^[1-9]\d*$/u.test(version) || !Number.isSafeInteger(Number(version))) throw new TypeError('key_version_invalid');
    if (key === undefined) continue;
    const bytes = typeof key === 'string' ? base64(key) : key instanceof Uint8Array ? Buffer.from(key) : null;
    if (bytes?.length !== 32 || (typeof key === 'string' && bytes.toString('base64') !== key)) throw new TypeError(`key_invalid: ${version}`);
    known.set(Number(version), bytes);
  }
  if (known.size === 0) throw new TypeError('keys_missing');
  return { current: Math.max(...known.keys()), writeFormat: 2, get(version) {
    const key = known.get(version);
    return key ? Promise.resolve(new Uint8Array(key)) : Promise.reject(new SecretUnavailable());
  } };
}

export function createVault({ tenantKeys, keys }: { tenantKeys: TenantKeyStore; keys: KeySource }): Vault {
  const cache = credentialCache<Dek>();

  async function unwrap(tenantId: string, wrapped: Sealed): Promise<Dek> {
    const bytes = base64(decrypt(await keys.get(wrapped.kekVersion), wrapped, tenantId));
    if (bytes.length !== 32) throw new SecretUnavailable();
    return { bytes, wrapped };
  }

  async function load(tenantId: string, create: boolean): Promise<Dek> {
    const cached = cache.get(tenantId);
    if (cached) return cached;
    let row = await tenantKeys.read(tenantId);
    if (!row && create) {
      const wrapped = encrypt(await keys.get(keys.current), randomBytes(32).toString('base64'), tenantId,
        { kekVersion: keys.current, dekVersion: 1, format: keys.writeFormat });
      row = await tenantKeys.insert(tenantId, wrapped);
    }
    if (!row) throw new SecretUnavailable();
    const dek = await unwrap(tenantId, row.wrapped);
    cache.set(tenantId, dek);
    return dek;
  }

  async function rewrapTenantKey(tenantId: string): Promise<boolean> {
    const row = await tenantKeys.read(tenantId);
    if (!row) throw new SecretUnavailable();
    if (row.wrapped.kekVersion === keys.current && row.wrapped.format === keys.writeFormat) return false;
    const dek = await unwrap(tenantId, row.wrapped);
    const wrapped = encrypt(await keys.get(keys.current), dek.bytes.toString('base64'), tenantId,
      { kekVersion: keys.current, dekVersion: row.wrapped.dekVersion, format: keys.writeFormat });
    const wrote = await tenantKeys.replace(tenantId, wrapped, row.version);
    cache.delete(tenantId);
    return wrote;
  }

  return {
    async seal(tenantId, connectionId, value) {
      const dek = await load(tenantId, true);
      let text: string;
      try { text = JSON.stringify(value); } catch { throw new SecretUnavailable(); }
      return encrypt(dek.bytes, text, `${tenantId}:${connectionId}`, {
        kekVersion: dek.wrapped.kekVersion, dekVersion: dek.wrapped.dekVersion, format: keys.writeFormat,
      });
    },
    async open(tenantId, connectionId, sealed) {
      let dek = await load(tenantId, false);
      if (dek.wrapped.dekVersion !== sealed.dekVersion) { cache.delete(tenantId); dek = await load(tenantId, false); }
      if (dek.wrapped.dekVersion !== sealed.dekVersion) throw new SecretUnavailable();
      try { return JSON.parse(decrypt(dek.bytes, sealed, `${tenantId}:${connectionId}`)) as unknown; } catch { throw new SecretUnavailable(); }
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
          if (latest.wrapped.kekVersion === keys.current && latest.wrapped.format === keys.writeFormat) { skipped += 1; done = true; break; }
        }
        if (!done) conflicts += 1;
      }
      return { rotated, skipped, conflicts };
    },
  };
}
