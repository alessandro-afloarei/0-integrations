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
- `get` and `list` never return `sealed`, `version`, or `accountKey`. `list` returns one owner's connections oldest-first; all IDs are **case-sensitive**.
- Optional `withAccount(provider, accountId)` returns every owner's connections to that provider account, for a deauthorization notice, which names an account and no owner. The handler requires it for an entry whose webhook declares `deauthorize`.
- Use [`postgresStore`](postgres.md), [`memoryStore`](testing.md), or verify a custom store with `checkConnectionStore`.
