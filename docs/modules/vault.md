# `vault`

`vault` seals arbitrary JSON with `createVault({ tenantKeys, keys })`. Call `seal` and `open` with the tenant and
connection IDs. It opens format 1 and writes the key source's chosen format; format 2 adds AAD.
Use `rewrapTenantKey` to move a tenant's data key to the current KEK or format without rewriting its secrets.

`keySource({ 1: process.env.KEK_1, 2: process.env.KEK_2 })` turns the app's key-encryption keys, by version, into the
key source: each 32 bytes, as exactly their standard base64, padding included (`openssl rand -base64 32`), or a
`Uint8Array`, an undefined one left out. Base64url, missing padding, whitespace or a trailing newline is refused: a key
read from a file with its newline is the mistake to catch loudly, not to decode past. Bytes are copied when it is built
and on every `get`, so changing an array afterwards changes no key. The highest version is current and the vault writes
format 2; `get` of a version not given rejects with `SecretUnavailable`. It generates and stores nothing. No key, a
version that is not a positive integer (`key_version_invalid`), or any other key (`key_invalid: 2`) is refused when it
is built, by a `TypeError` whose message holds no key and no invalid label. To rotate, add the next version: a new
tenant's data key is wrapped under it, while an existing tenant's seals stay on the version its data key was wrapped
under until `rewrapTenantKey` moves that key to the new one. Keep the old version until every tenant is rewrapped: once
it is removed, a tenant still on it is refused, even for what was sealed after the rotation.

The [handler](handler.md) keeps its connections in a `ConnectionStore`, `{ connections, tenantKeys }`: `tenantKeys` is the vault's
`TenantKeyStore`, and `connections` is a `SecretStore` (so `accessToken({ secrets: store.connections, … })` reads and
refreshes it) that also inserts, gets, lists and removes connections. A `Connection` is a row as `get` and `list` answer
it: its id, tenant, owner, provider (the entry id), the sign-in `kind` it was made with, its `account` (null where the
entry's identify names no id) and its plain `values`, never a secret. A `NewConnection` adds the sealed secret and the
`accountKey` that `insert` matches on: an insert of a row whose tenant, owner, provider and non-null account key a kept
row shares answers that row's id and version and stores nothing, so a reconnect keeps its connection id. `get` and
`list` never answer the sealed secret, the version or the account key; `list` answers one owner's connections, oldest
first, and `remove` deletes only that owner's row. Ids are case-sensitive: `Bob` and `bob` are two owners, so a store
compares them exactly (not under a case-insensitive collation). Check an implementation with `checkConnectionStore` from
`testing`.
