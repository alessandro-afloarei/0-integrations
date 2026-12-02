# Bunny Storage

Generated from [`src/catalogue/bunnystorage.ts`](../../src/catalogue/bunnystorage.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://bunny.net/docs/storage/http>
- Id: `bunnystorage`, imported from `0-integrations/catalogue/bunnystorage`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{region}/{storageZoneName}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `accesskey` header as `{password}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person | `storage.bunnycdn.com` | `storage.bunnycdn.com`, `uk.storage.bunnycdn.com`, `ny.storage.bunnycdn.com`, `la.storage.bunnycdn.com`, `sg.storage.bunnycdn.com`, `se.storage.bunnycdn.com`, `br.storage.bunnycdn.com`, `jh.storage.bunnycdn.com`, `syd.storage.bunnycdn.com` | The endpoint of the zone's primary region, shown on its Access page: Frankfurt is storage.bunnycdn.com. |
| `storageZoneName` | Storage zone name | the person |  |  |  |
| `password` | Storage zone read-only password | the person, secret |  |  | The storage zone's read-only password, in its FTP \& API Access tab: it lists and downloads every file of the zone. The main password also uploads and deletes. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.files.list(…)`

`GET /{path}/` · [docs](<https://bunny.net/docs/api-reference/storage/browse-files/list-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | a string | yes | A folder in the zone, its parts split by `/` (the root is `files.listRoot`). |

Returns a list, each an object with `Guid` (a string), `ObjectName?` (a string), `Path?` (a string), `Length?` (an integer), `IsDirectory?` (a boolean), `LastChanged?` (a string), `DateCreated?` (a string).

### `api.files.listRoot(…)`

`GET /` · [docs](<https://bunny.net/docs/api-reference/storage/browse-files/list-files>)

Returns a list, each an object with `Guid` (a string), `ObjectName?` (a string), `Path?` (a string), `Length?` (an integer), `IsDirectory?` (a boolean), `LastChanged?` (a string), `DateCreated?` (a string).

### `api.files.download(…)`

`GET /{path}` · [docs](<https://bunny.net/docs/api-reference/storage/manage-files/download-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | a string | yes | The file's path in the zone, its folders split by `/`. |

Returns the provider's `Response`, body unread.
