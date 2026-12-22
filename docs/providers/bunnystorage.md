# Bunny Storage

Generated from [`src/catalogue/bunnystorage.ts`](../../src/catalogue/bunnystorage.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://bunny.net/docs/storage/http>
- Import: `import { bunnystorage } from '0-integrations/catalogue/bunnystorage'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{region}/{storageZoneName}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `accesskey` header as `{password}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the user | `storage.bunnycdn.com` | `storage.bunnycdn.com`, `uk.storage.bunnycdn.com`, `ny.storage.bunnycdn.com`, `la.storage.bunnycdn.com`, `sg.storage.bunnycdn.com`, `se.storage.bunnycdn.com`, `br.storage.bunnycdn.com`, `jh.storage.bunnycdn.com`, `syd.storage.bunnycdn.com` | The endpoint of the zone's primary region, shown on its Access page: Frankfurt is storage.bunnycdn.com. |
| `storageZoneName` | Storage zone name | the user |  |  |  |
| `password` | Storage zone read-only password | the user, secret |  |  | The storage zone's read-only password, in its FTP \& API Access tab: it lists and downloads every file of the zone. The main password also uploads and deletes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.list(…)`

`GET /{path}/` · [docs](<https://bunny.net/docs/api-reference/storage/browse-files/list-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | `string` | yes | A folder in the zone, its parts split by `/` (the root is `files.listRoot`). |

Returns `{ Guid: string; ObjectName?: string; Path?: string; Length?: integer; IsDirectory?: boolean; LastChanged?: string; DateCreated?: string }[]`.

### `api.files.listRoot(…)`

`GET /` · [docs](<https://bunny.net/docs/api-reference/storage/browse-files/list-files>)

Returns `{ Guid: string; ObjectName?: string; Path?: string; Length?: integer; IsDirectory?: boolean; LastChanged?: string; DateCreated?: string }[]`.

### `api.files.download(…)`

`GET /{path}` · [docs](<https://bunny.net/docs/api-reference/storage/manage-files/download-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | `string` | yes | The file's path in the zone, its folders split by `/`. |

Returns unread `Response`.
