import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { Account } from './account.js';
import type { Entry } from './catalogue.js';
import { SecretUnavailable } from './errors.js';

export type Sealed = {
  ciphertext: string; iv: string; authTag: string; kekVersion: number; dekVersion: number; format: 1 | 2;
};
export type KeySource = { current: number; writeFormat: 1 | 2; get(version: number): Promise<Uint8Array> };
export interface SecretStore {
  read(connectionId: string): Promise<{ tenantId: string; sealed: Sealed; version: number } | null>;
  replace(connectionId: string, sealed: Sealed, expected: number): Promise<boolean>;
}
export interface TenantKeyStore {
  read(tenantId: string): Promise<{ wrapped: Sealed; version: number } | null>;
  insert(tenantId: string, wrapped: Sealed): Promise<{ wrapped: Sealed; version: number }>;
  replace(tenantId: string, wrapped: Sealed, expected: number): Promise<boolean>;
}
/** A kept connection: whose it is, the entry and the sign-in it was made with, its account (null where the entry's
 * identify names no id) and the plain values it keeps, never a secret. */
export type Connection = {
  id: string; tenantId: string; ownerId: string; provider: string; kind: Entry['auth'][number]['kind'];
  account: Account | null; values: Readonly<Record<string, unknown>>;
};
/** A connection to insert: its sealed secret, and its account's key (null for none), held only for matching. */
export type NewConnection = Connection & { accountKey: string | null; sealed: Sealed };
/** The connections an app keeps: a `SecretStore` that also inserts, gets, lists and removes them. `get` and `list` never
 * answer the sealed secret, the version or the account key, and every row read is a copy. */
export interface Connections extends SecretStore {
  /** Stores the row and answers its id and version; where a row of the same tenant, owner, provider and non-null
   * `accountKey` exists, answers that row's and stores nothing, inserts at once of one account included. A null
   * `accountKey` is never matched. */
  insert(row: NewConnection): Promise<{ id: string; version: number }>;
  get(id: string): Promise<Connection | null>;
  /** That owner's connections, oldest first. */
  list(tenantId: string, ownerId: string): Promise<readonly Connection[]>;
  /** Deletes the row only when it is that owner's: whether one was deleted. */
  remove(id: string, tenantId: string, ownerId: string): Promise<boolean>;
}
export type ConnectionStore = { connections: Connections; tenantKeys: TenantKeyStore };
export type Vault = {
  seal(tenantId: string, connectionId: string, value: unknown): Promise<Sealed>;
  open(tenantId: string, connectionId: string, sealed: Sealed): Promise<unknown>;
  rewrapTenantKey(tenantId: string): Promise<boolean>;
};

type Dek = { bytes: Buffer; wrapped: Sealed; at: number };

// Lenient on purpose: Postgres's encode(…, 'base64') breaks lines every 76 characters; GCM's tag proves the bytes.
const base64 = (value: string) => Buffer.from(value, 'base64');

function encrypt(key: Uint8Array, text: string, aad: string, metadata: Pick<Sealed, 'kekVersion' | 'dekVersion' | 'format'>): Sealed {
  try {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    if (metadata.format === 2) cipher.setAAD(Buffer.from(aad));
    return {
      ...metadata, iv: iv.toString('base64'),
      ciphertext: Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]).toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    };
  } catch {
    throw new SecretUnavailable();
  }
}

function decrypt(key: Uint8Array, sealed: Sealed, aad: string): string {
  try {
    const iv = base64(sealed.iv);
    const tag = base64(sealed.authTag);
    if (iv.length !== 12 || tag.length !== 16) throw new SecretUnavailable();
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    if (sealed.format === 2) decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(base64(sealed.ciphertext)), decipher.final()]).toString('utf8');
  } catch {
    throw new SecretUnavailable();
  }
}

/** The app's key-encryption keys by version, each 32 bytes, as exactly their standard base64 or a `Uint8Array`, kept
 * and served as copies; an undefined one is left out. The highest version is current, written in format 2. No key, a
 * version that is not a positive integer, or another key is refused here, by a `TypeError` naming no key and no invalid label. */
export function keySource(keys: Readonly<Record<number, string | Uint8Array | undefined>>): KeySource {
  const known = new Map<number, Uint8Array>();
  for (const [version, key] of Object.entries(keys)) {
    if (!/^[1-9]\d*$/u.test(version) || !Number.isSafeInteger(Number(version))) throw new TypeError('key_version_invalid');
    if (key === undefined) continue;
    // Exactly the base64 of the bytes, or a Uint8Array of them, copied: a key read with its file's newline is refused.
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
  const cache = new Map<string, Dek>();

  async function unwrap(tenantId: string, wrapped: Sealed): Promise<Dek> {
    const kek = await keys.get(wrapped.kekVersion);
    const bytes = base64(decrypt(kek, wrapped, tenantId));
    if (bytes.length !== 32) throw new SecretUnavailable();
    return { bytes, wrapped, at: Date.now() };
  }

  async function load(tenantId: string, create: boolean): Promise<Dek> {
    const cached = cache.get(tenantId);
    cache.delete(tenantId);
    if (cached && Date.now() - cached.at < 5 * 60_000) {
      cache.set(tenantId, cached);
      return cached;
    }
    let row = await tenantKeys.read(tenantId);
    if (!row && create) {
      const kek = await keys.get(keys.current);
      const wrapped = encrypt(kek, randomBytes(32).toString('base64'), tenantId,
        { kekVersion: keys.current, dekVersion: 1, format: keys.writeFormat });
      row = await tenantKeys.insert(tenantId, wrapped);
    }
    if (!row) throw new SecretUnavailable();
    const dek = await unwrap(tenantId, row.wrapped);
    cache.set(tenantId, dek);
    const oldest = cache.keys().next().value;
    if (cache.size > 256 && oldest !== undefined) cache.delete(oldest);
    return dek;
  }

  return {
    async seal(tenantId, connectionId, value) {
      const dek = await load(tenantId, true);
      let text: string;
      try {
        text = JSON.stringify(value);
      } catch {
        throw new SecretUnavailable();
      }
      return encrypt(dek.bytes, text, `${tenantId}:${connectionId}`, {
        kekVersion: dek.wrapped.kekVersion, dekVersion: dek.wrapped.dekVersion, format: keys.writeFormat,
      });
    },
    async open(tenantId, connectionId, sealed) {
      let dek = await load(tenantId, false);
      if (dek.wrapped.dekVersion !== sealed.dekVersion) {
        cache.delete(tenantId);
        dek = await load(tenantId, false);
      }
      if (dek.wrapped.dekVersion !== sealed.dekVersion) throw new SecretUnavailable();
      try {
        return JSON.parse(decrypt(dek.bytes, sealed, `${tenantId}:${connectionId}`)) as unknown;
      } catch {
        throw new SecretUnavailable();
      }
    },
    async rewrapTenantKey(tenantId) {
      const row = await tenantKeys.read(tenantId);
      if (!row) throw new SecretUnavailable();
      if (row.wrapped.kekVersion === keys.current && row.wrapped.format === keys.writeFormat) return false;
      const dek = await unwrap(tenantId, row.wrapped);
      const kek = await keys.get(keys.current);
      const wrapped = encrypt(kek, dek.bytes.toString('base64'), tenantId,
        { kekVersion: keys.current, dekVersion: row.wrapped.dekVersion, format: keys.writeFormat });
      const wrote = await tenantKeys.replace(tenantId, wrapped, row.version);
      cache.delete(tenantId);
      return wrote;
    },
  };
}
