# Smartsheet

Generated from [`src/catalogue/smartsheet.ts`](../../src/catalogue/smartsheet.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.smartsheet.com/api/smartsheet/guides/basics/authentication.md>
- Import: `import { smartsheet } from '0-integrations/catalogue/smartsheet'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/2.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Smartsheet product | the user | `api.smartsheet.com` | `api.smartsheet.com`, `api.smartsheetgov.com`, `api.smartsheet.eu`, `api.smartsheet.au` | Each product has its own host: api.smartsheet.com for Smartsheet, api.smartsheetgov.com for Smartsheet Gov, api.smartsheet.eu for Smartsheet Regions Europe, api.smartsheet.au for Smartsheet Regions Australia. |
| `accessToken` | API access token | the user, secret |  |  | For your own Smartsheet account, made in the product you picked (a token works there alone): Smartsheet recommends OAuth for apps acting for other people. The API needs a Business or Enterprise plan, and a viewer cannot write to a sheet. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.rows.list(…)`

`GET /sheets/{sheetId}` · [docs](<https://developers.smartsheet.com/api/smartsheet/openapi/sheets/getsheet.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `sheetId` | path | `number` | yes |
| `pageSize` | query | `number` | no |

Yields `{ id: number; sheetId?: number; parentId?: number; rowNumber?: number; permaLink?: string; createdAt?: unknown; modifiedAt?: unknown; cells?: { columnId?: number; value?: unknown }[] }`.

Paged (`page`), read with `for await`.

### `api.rows.get(…)`

`GET /sheets/{sheetId}/rows/{rowId}` · [docs](<https://developers.smartsheet.com/api/smartsheet/openapi/rows/row-get.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `sheetId` | path | `number` | yes |
| `rowId` | path | `number` | yes |

Returns `{ id: number; sheetId?: number; parentId?: number; rowNumber?: number; permaLink?: string; createdAt?: unknown; modifiedAt?: unknown; cells?: { columnId?: number; value?: unknown }[] }` (or `null` on 404).

### `api.rows.create(…)`

`POST /sheets/{sheetId}/rows` · [docs](<https://developers.smartsheet.com/api/smartsheet/openapi/rows/rows-addtosheet.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | `number` | yes |  |
| `cells` | body | `{ columnId: number; value: unknown }[]` | no | Each cell names its column and its value (Smartsheet also takes a formula or an objectValue instead). |
| `parentId` | body | `number` | no |  |

Returns `{ message?: string; resultCode?: number; result?: unknown }`.

### `api.rows.update(…)`

`PUT /sheets/{sheetId}/rows` · [docs](<https://developers.smartsheet.com/api/smartsheet/openapi/rows/update-rows.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | `number` | yes |  |
| `id` | body | `number` | yes |  |
| `cells` | body | `{ columnId: number; value: unknown }[]` | no | Each cell names its column and its value (Smartsheet also takes a formula or an objectValue instead). |
| `parentId` | body | `number` | no |  |

Returns `{ message?: string; resultCode?: number; result?: { id: number; sheetId?: number; parentId?: number; rowNumber?: number; permaLink?: string; createdAt?: unknown; modifiedAt?: unknown; cells?: { columnId?: number; value?: unknown }[] }[] }`.

### `api.sheets.list(…)`

`GET /sheets` · [docs](<https://developers.smartsheet.com/api/smartsheet/openapi/sheets/list-sheets.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `pageSize` | query | `number` | no |

Yields `{ id: number; name?: string; permalink?: string; createdAt?: unknown; modifiedAt?: unknown }`.

Paged (`page`), read with `for await`.
