# Wrike

Generated from [`src/catalogue/wrike.ts`](../../src/catalogue/wrike.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.wrike.com/docs/oauth-20-authorization>
- Import: `import { wrike } from '0-integrations/catalogue/wrike'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.wrike` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.wrike.com/oauth2/authorize/v4`; the code is exchanged at `https://login.wrike.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- `{host}`: kept at sign-in from the token answer's `host`.

- Redirect URI: `<baseUrl>/callback/wrike`.
- Scopes: `wsReadWrite`.
- Refresh: `https://{host}/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tasks.list(…)`

`GET /folders/{folderId}/tasks` · [docs](<https://developers.wrike.com/reference/getfolderssingletasks>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `folderId` | path | `string` | yes |
| `pageSize` | query | `number` | yes |

Yields `{ id: string; title?: string; status?: string; importance?: string; permalink?: string; createdDate?: string; updatedDate?: string }`.

Paged (`cursor`), read with `for await`.

### `api.tasks.get(…)`

`GET /tasks/{taskIds}` · [docs](<https://developers.wrike.com/reference/gettasksmulti>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `taskIds` | path | `string` | yes |

Returns `{ data: { id: string; title?: string; status?: string; importance?: string; permalink?: string; createdDate?: string; updatedDate?: string }[] }` (or `null` on 404).

### `api.tasks.create(…)`

`POST /folders/{folderId}/tasks` · [docs](<https://developers.wrike.com/reference/postfolderssingletasks>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `folderId` | path | `string` | yes |
| `title` | query | `string` | yes |
| `description` | query | `string` | no |
| `status` | query | `string` (`Active`, `Deferred`, `Completed`, `Cancelled`) | no |
| `importance` | query | `string` (`High`, `Low`, `Normal`) | no |

Returns `{ data: { id: string; title?: string; status?: string; importance?: string; permalink?: string; createdDate?: string; updatedDate?: string }[] }`.

### `api.tasks.update(…)`

`PUT /tasks/{taskId}` · [docs](<https://developers.wrike.com/reference/puttaskssingle>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `taskId` | path | `string` | yes |
| `title` | query | `string` | no |
| `description` | query | `string` | no |
| `status` | query | `string` (`Active`, `Deferred`, `Completed`, `Cancelled`) | no |
| `importance` | query | `string` (`High`, `Low`, `Normal`) | no |

Returns `{ data: { id: string; title?: string; status?: string; importance?: string; permalink?: string; createdDate?: string; updatedDate?: string }[] }`.

### `api.folders.list(…)`

`GET /folders` · [docs](<https://developers.wrike.com/reference/getfoldersempty>)

Returns `{ data: { id: string; title?: string; childIds?: string[] }[] }`.
