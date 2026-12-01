# `vault`

`vault` seals arbitrary JSON with `createVault({ tenantKeys, keys })`. Call `seal` and `open` with the tenant and
connection IDs. It opens format 1 and writes the key source's chosen format; format 2 adds AAD.
Use `rewrapTenantKey` to move a tenant's data key to the current KEK or format without rewriting its secrets.

`keySource({ 1: process.env.KEK_1, 2: process.env.KEK_2 })` turns the app's key-encryption keys, by version, into the
key source: each 32 bytes, as base64 text (`openssl rand -base64 32`) or bytes, an undefined one left out. The highest
version is current and the vault writes format 2; `get` of a version not given rejects with `SecretUnavailable`. It
generates and stores nothing. No key, a version that is not a positive integer, or a key that is not 32 bytes is refused
when it is built, by a `TypeError` whose message names the version alone (`key_invalid: 2`). To rotate, add the next
version: new seals use it, old ones still open, and `rewrapTenantKey` moves each tenant's data key to it.
