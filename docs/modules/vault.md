# `vault`

`vault` envelope-encrypts JSON secrets under per-tenant data encryption keys (DEKs), wrapped by your versioned key-encryption keys (KEKs).

## Exports

- **`createVault({ tenantKeys, keys })`** — Returns `{ seal, open, rewrapTenantKey, rewrapAllTenantKeys }`.
  - `seal` / `open` bind secrets to `(tenantId, connectionId)` using format 2 AAD (and still read format 1).
  - `rewrapTenantKey` / `rewrapAllTenantKeys` re-wrap tenant DEKs under the newest KEK without touching stored secrets (requires `tenantKeys.list` for bulk rotation).
- **`keySource({ 1: process.env.KEK_1, 2: process.env.KEK_2 })`** — Builds a `KeySource` from versioned 32-byte keys (standard padded base64 from `openssl rand -base64 32`, or `Uint8Array`).
  - Strict validation: rejects whitespace, trailing newlines, missing padding, base64url, or invalid version numbers (`key_version_invalid`, `key_invalid`).
  - Highest version is active for new wraps. Keep older versions configured until every tenant is rewrapped with `rewrapTenantKey`.

## Keep the key in a KMS

With `keySource` your app holds the key that protects every customer's secrets. With a KMS it never does: the KMS wraps and unwraps each tenant's key, and who may ask is decided and logged there.

```ts
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { awsKms } from '0-integrations/aws-kms';

const app = integrations({ /* ... */ keySource: awsKms({
  region: 'eu-central-1',
  keys: { 1: 'arn:aws:kms:eu-central-1:111122223333:key/1234abcd-…' },
  credentials: fromNodeProviderChain(), // or any function that answers { accessKeyId, secretAccessKey, sessionToken? }
}) });
```

- **The role** needs `kms:Encrypt` and `kms:Decrypt` on the key, which is a symmetric one. No AWS package is needed for the requests. They go to the region's own address, also in China and the European sovereign cloud; `endpoint` takes another, such as a FIPS or VPC one.
- **The tenant's id** goes along as the encryption context `{ tenant }`: what was wrapped for one tenant does not unwrap as another's. CloudTrail shows it in plain text.
- **How often it is asked:** once for a new tenant, then once for each tenant every five minutes in each process that uses its connections. The unwrapped key of a tenant is in the process's memory for that time.
- **When it does not answer,** a request is tried three times, and then the call fails with `kms_failed: <what AWS called it>`. No connection is marked for it.
- **Give the key by its ARN.** With an alias that is later moved to another key, what the first one wrapped no longer unwraps. To change the key, add a version.
- **For another KMS,** `remoteKeys({ versions, wrap, unwrap })` takes two functions of yours. `name` is what `versions` has for the key, and `tenantId` must be bound to what is wrapped:

  ```ts
  import { remoteKeys } from '0-integrations/vault';

  const keySource = remoteKeys({ versions: { 1: 'projects/p/locations/eu/keyRings/r/cryptoKeys/k' },
    wrap: async (key, name, tenantId) => (await kms.encrypt({ name, plaintext: key, additionalAuthenticatedData: Buffer.from(tenantId) }))[0].ciphertext,
    unwrap: async (wrapped, name, tenantId) => (await kms.decrypt({ name, ciphertext: wrapped, additionalAuthenticatedData: Buffer.from(tenantId) }))[0].plaintext });
  ```

### Move there from a key of your own

1. Deploy with both: `awsKms({ …, keys: { 2: arn }, local: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }) })`. Versions in the KMS must be higher than your own. New tenants are wrapped by the KMS, and the others still open. Every process has to run this before the next step.
2. Run `await app.rewrapAllTenantKeys()` until it answers `conflicts: 0`. No secret is touched.
3. Deploy without `local`, and delete the old key. A backup of the database from before step 2 still needs it.

## Change the tenants' keys

Each tenant's secrets are sealed with a key of their own. `app.rotateTenantKeys({ onError })`, run once a day, gives a tenant a new one once theirs is 90 days old:

```ts
await app.rotateTenantKeys({ onError: (error, at) => { report(error, at); } }); // { started: 3, resealed: 41, ended: 2, failed: 0, done: true }
```

- **A change takes two runs.** The first makes the new key and seals the tenant's secrets with it: sign-ins and webhook secrets. Another process can go on sealing with the old one for some minutes, so both are kept. The next day's run, at least 20 hours later, seals anew what it still finds, and when nothing is left forgets the old key. Customers notice nothing. (A process that stands still for all that time, just between sealing a renewed sign-in and writing it, writes one that no longer opens: that customer signs in again.)
- **What could not be opened** goes to `onError` and keeps the tenant's old key, so that nothing is lost. Each run tries again.
- **`maxAgeMs`** is how old a key may get. A key from before 0.22.0 has no date, and is changed by the first run. **`until`** stops a run that must end, with `done: false`; the next one begins anew and passes over what is done.
- **Your own store** needs `connections.reseal` and `connections.all`, and has to keep a tenant key's `madeAt` and `previous`. Each change checks that first, and throws `store_previous_key_lost` before anything depends on it.

## The `ConnectionStore` seam

[`handler`](handler.md) stores connections and tenant keys through `ConnectionStore` (`{ connections, tenantKeys }`):

- `tenantKeys` is a `TenantKeyStore`; `connections` extends `SecretStore` with `insert`, `get`, `list`, and `remove`.
- `insert` deduplicates on `(tenantId, ownerId, provider, accountKey)` when `accountKey` is non-null, preserving the existing `connectionId` on reconnect.
- Store the authorization time at insert. A successful `replace(id, sealed, expected, { unverified })` records a new authorization time and the key check result. A refresh omits the fourth argument and preserves both. Every successful replacement advances the secret version.
- `remove(id, tenantId, ownerId, guard?)` checks ownership and both optional guards atomically with deletion. Return `false` on a version mismatch, a non-finite `guard.authorizedBy` or an authorization newer than the cutoff (epoch milliseconds, including fractions). Keep application and store clocks synchronized and preserve sub-millisecond precision. The cutoff includes equal timestamps, so clock skew or rounding can make a later reconnect look old enough to delete.
- `get` and `list` never return `sealed`, `version`, or `accountKey`. `list` returns one owner's connections oldest-first; all IDs are **case-sensitive**.
- Optional `withAccount(provider, accountId)` returns every owner's connections to that provider account. The handler requires it for an entry whose webhook declares `deauthorize` and has a shared secret. Custom stores must enforce the deletion guards even when the row changed after lookup.
- Optional `webhook` has `read(id)` and `write(id, sealed, replace)`, for the sealed secret of [a connection's own webhook address](handler.md#a-webhook-address-for-each-connection). `write` keeps a secret that is there unless `replace` is true, decides that atomically, and answers whether it wrote. The secret is never in what `get` and `list` return, and is deleted with the connection.
- Optional `reseal(id, from, to)` puts `to` in the place of the connection's sealed secret, or of that of its webhook address, where that is exactly `from`, and answers whether it was. It changes nothing else: not the version, the status or any time. [`rotateTenantKeys`](#change-the-tenants-keys) needs it.
- Optional `all(after, limit, tenantId?)` returns everyone's connections, or those of one tenant, in the order of their ids, at most `limit` of them, beginning with the one that follows `after`, or with the first for `null`. [`keepAlive` and `allConnections`](handler.md#every-customers-connections) need it.
- Use [`postgresStore`](postgres.md), [`memoryStore`](testing.md), or verify a custom store with `checkConnectionStore`.
