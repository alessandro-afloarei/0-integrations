# `vault`

`vault` envelope-encrypts JSON secrets under per-tenant data encryption keys (DEKs), wrapped by your versioned key-encryption keys (KEKs).

## Exports

- **`createVault({ tenantKeys, keys })`** — Returns `{ seal, open, rewrapTenantKey, rewrapAllTenantKeys }`.
  - `seal` / `open` bind secrets to `(tenantId, connectionId)` using format 2 AAD (and still read format 1).
  - `rewrapTenantKey` / `rewrapAllTenantKeys` re-wrap tenant DEKs under the newest KEK without touching stored secrets (requires `tenantKeys.list` for bulk rotation).
- **`keySource({ 1: process.env.KEK_1, 2: process.env.KEK_2 })`** — Builds a `KeySource` from versioned 32-byte keys (standard padded base64 from `openssl rand -base64 32`, or `Uint8Array`).
  - Strict validation: rejects whitespace, trailing newlines, missing padding, base64url, or invalid version numbers (`key_version_invalid`, `key_invalid`).
  - Highest version is active for new wraps. Keep older versions configured until every tenant is rewrapped with `rewrapTenantKey`.

## The `ConnectionStore` seam

[`handler`](handler.md) stores connections and tenant keys through `ConnectionStore` (`{ connections, tenantKeys }`):

- `tenantKeys` is a `TenantKeyStore`; `connections` extends `SecretStore` with `insert`, `get`, `list`, and `remove`.
- `insert` deduplicates on `(tenantId, ownerId, provider, accountKey)` when `accountKey` is non-null, preserving the existing `connectionId` on reconnect.
- Store the authorization time at insert. A successful `replace(id, sealed, expected, { unverified })` records a new authorization time and the key check result. A refresh omits the fourth argument and preserves both. Every successful replacement advances the secret version.
- `remove(id, tenantId, ownerId, guard?)` checks ownership and both optional guards atomically with deletion. Return `false` on a version mismatch, a non-finite `guard.authorizedBy` or an authorization newer than the cutoff (epoch milliseconds, including fractions). Keep application and store clocks synchronized and preserve sub-millisecond precision. The cutoff includes equal timestamps, so clock skew or rounding can make a later reconnect look old enough to delete.
- `get` and `list` never return `sealed`, `version`, or `accountKey`. `list` returns one owner's connections oldest-first; all IDs are **case-sensitive**.
- Optional `withAccount(provider, accountId)` returns every owner's connections to that provider account. The handler requires it for an entry whose webhook declares `deauthorize` and has a shared secret. Custom stores must enforce the deletion guards even when the row changed after lookup.
- Optional `webhook` has `read(id)` and `write(id, sealed, replace)`, for the sealed secret of [a connection's own webhook address](handler.md#a-webhook-address-for-each-connection). `write` keeps a secret that is there unless `replace` is true, decides that atomically, and answers whether it wrote. The secret is never in what `get` and `list` return, and is deleted with the connection.
- Optional `all(after, limit)` returns everyone's connections in the order of their ids, at most `limit` of them, beginning with the one that follows `after`, or with the first for `null`. [`keepAlive` and `allConnections`](handler.md#every-customers-connections) need it.
- Use [`postgresStore`](postgres.md), [`memoryStore`](testing.md), or verify a custom store with `checkConnectionStore`.
