# Couchdrop

Generated from [`src/catalogue/couchdrop.ts`](../../src/catalogue/couchdrop.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.couchdrop.io/domains-and-accounts/master>
- Import: `import { couchdrop } from '0-integrations/catalogue/couchdrop'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.couchdrop.io`
- Base `fileio`: `https://fileio.couchdrop.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | A token from the API Tokens page, made for a Couchdrop user with read-only permission on only the folder the app needs. A token has its user's permissions: a wider user's can also change files or reach other folders, and an administrator's can manage the whole account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

`POST /file/ls` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/managing-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | no | The folder path. |

Returns `{ ls: { filename: string; modtime?: integer; is_dir?: boolean }[] }`.

### `api.items.get(…)`

`POST /file/lstat` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/managing-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | no | The file's or folder's path. |

Returns `{ lstat: { filename: string; modtime?: integer; is_dir?: boolean } }`.

### `api.items.download(…)`

`POST /file/download` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/downloading-a-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | `string` | no | The file's full path. |

Returns unread `Response`.
