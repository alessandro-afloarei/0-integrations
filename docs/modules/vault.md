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
