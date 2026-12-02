# Smartsheet

Generated from [`src/catalogue/smartsheet.ts`](../../src/catalogue/smartsheet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `smartsheet`, imported from `0-integrations/catalogue/smartsheet`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.smartsheet.com/api/smartsheet/guides/basics/authentication.md
- Base URL: `https://{apiHost}/2.0`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Smartsheet product | the person | `api.smartsheet.com` | `api.smartsheet.com`, `api.smartsheetgov.com`, `api.smartsheet.eu`, `api.smartsheet.au` | Each product has its own host: api.smartsheet.com for Smartsheet, api.smartsheetgov.com for Smartsheet Gov, api.smartsheet.eu for Smartsheet Regions Europe, api.smartsheet.au for Smartsheet Regions Australia. |
| `accessToken` | API access token | the person, secret |  |  | For your own Smartsheet account, made in the product you picked (a token works there alone): Smartsheet recommends OAuth for apps acting for other people. The API needs a Business or Enterprise plan, and a viewer cannot write to a sheet. |

```ts
import { smartsheet } from '0-integrations/catalogue/smartsheet';

// In integrations({ ... }):
entries: [smartsheet],

// The person's form posts { secret: { accessToken }, values: { apiHost } } to https://app.example.com/api/integrations/connect/smartsheet.
const api = await app.open(smartsheet, connectionId, owner);
const answer = await api?.rows.list({ sheetId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `rows.list`

`GET /sheets/{sheetId}` · [docs](https://developers.smartsheet.com/api/smartsheet/openapi/sheets/getsheet.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | a number | yes |  |
| `pageSize` | query | a number | no |  |

Returns an object with `totalRowCount?` (a number), `rows` (a list, each an object with `id` (a number), `sheetId?` (a number), `parentId?` (a number), `rowNumber?` (a number), `permaLink?` (a string), `createdAt?` (any JSON value), `modifiedAt?` (any JSON value), `cells?` (a list, each an object with `columnId?` (a number), `value?` (any JSON value))).

Paged (`page`): a walk reads the records at `rows`.

### `rows.get`

`GET /sheets/{sheetId}/rows/{rowId}` · [docs](https://developers.smartsheet.com/api/smartsheet/openapi/rows/row-get.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | a number | yes |  |
| `rowId` | path | a number | yes |  |

Returns an object with `id` (a number), `sheetId?` (a number), `parentId?` (a number), `rowNumber?` (a number), `permaLink?` (a string), `createdAt?` (any JSON value), `modifiedAt?` (any JSON value), `cells?` (a list, each an object with `columnId?` (a number), `value?` (any JSON value)), or null when it is not found.

### `rows.create`

`POST /sheets/{sheetId}/rows` · [docs](https://developers.smartsheet.com/api/smartsheet/openapi/rows/rows-addtosheet.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | a number | yes |  |
| `cells` | body | a list, each an object with `columnId` (a number), `value` (any JSON value) | no | Each cell names its column and its value (Smartsheet also takes a formula or an objectValue instead). |
| `parentId` | body | a number | no |  |

Returns an object with `message?` (a string), `resultCode?` (a number), `result?` (any JSON value).

### `rows.update`

`PUT /sheets/{sheetId}/rows` · [docs](https://developers.smartsheet.com/api/smartsheet/openapi/rows/update-rows.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sheetId` | path | a number | yes |  |
| `id` | body | a number | yes |  |
| `cells` | body | a list, each an object with `columnId` (a number), `value` (any JSON value) | no | Each cell names its column and its value (Smartsheet also takes a formula or an objectValue instead). |
| `parentId` | body | a number | no |  |

Returns an object with `message?` (a string), `resultCode?` (a number), `result?` (a list, each an object with `id` (a number), `sheetId?` (a number), `parentId?` (a number), `rowNumber?` (a number), `permaLink?` (a string), `createdAt?` (any JSON value), `modifiedAt?` (any JSON value), `cells?` (a list, each an object with `columnId?` (a number), `value?` (any JSON value))).

### `sheets.list`

`GET /sheets` · [docs](https://developers.smartsheet.com/api/smartsheet/openapi/sheets/list-sheets.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | a number | no |  |

Returns an object with `pageNumber?` (a number), `totalPages?` (a number), `data` (a list, each an object with `id` (a number), `name?` (a string), `permalink?` (a string), `createdAt?` (any JSON value), `modifiedAt?` (any JSON value)).

Paged (`page`): a walk reads the records at `data`.
