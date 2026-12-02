# Bunny Storage

Generated from [`src/catalogue/bunnystorage.ts`](../../src/catalogue/bunnystorage.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bunnystorage`, imported from `0-integrations/catalogue/bunnystorage`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://bunny.net/docs/storage/http
- Base URL: `https://{region}/{storageZoneName}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person | `storage.bunnycdn.com` | `storage.bunnycdn.com`, `uk.storage.bunnycdn.com`, `ny.storage.bunnycdn.com`, `la.storage.bunnycdn.com`, `sg.storage.bunnycdn.com`, `se.storage.bunnycdn.com`, `br.storage.bunnycdn.com`, `jh.storage.bunnycdn.com`, `syd.storage.bunnycdn.com` | The endpoint of the zone's primary region, shown on its Access page: Frankfurt is storage.bunnycdn.com. |
| `storageZoneName` | Storage zone name | the person |  |  |  |
| `password` | Storage zone read-only password | the person, secret |  |  | The storage zone's read-only password, in its FTP & API Access tab: it lists and downloads every file of the zone. The main password also uploads and deletes. |

```ts
import { bunnystorage } from '0-integrations/catalogue/bunnystorage';

// In integrations({ ... }):
entries: [bunnystorage],

// The person's form posts { secret: { password }, values: { region, storageZoneName } } to https://app.example.com/api/integrations/connect/bunnystorage.
const api = await app.open(bunnystorage, connectionId, owner);
const answer = await api?.files.list({ path: … });
```

## Operations

A key ending in `?` may be missing or null.

### `files.list`

`GET /{path}/` · [docs](https://bunny.net/docs/api-reference/storage/browse-files/list-files)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path | a string | yes | A folder in the zone, its parts split by `/` (the root is `files.listRoot`). |

Returns a list, each an object with `Guid` (a string), `ObjectName?` (a string), `Path?` (a string), `Length?` (an integer), `IsDirectory?` (a boolean), `LastChanged?` (a string), `DateCreated?` (a string).

### `files.listRoot`

`GET /` · [docs](https://bunny.net/docs/api-reference/storage/browse-files/list-files)

Returns a list, each an object with `Guid` (a string), `ObjectName?` (a string), `Path?` (a string), `Length?` (an integer), `IsDirectory?` (a boolean), `LastChanged?` (a string), `DateCreated?` (a string).

### `files.download`

`GET /{path}` · [docs](https://bunny.net/docs/api-reference/storage/manage-files/download-file)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path | a string | yes | The file's path in the zone, its folders split by `/`. |

Returns the file's bytes.
