# Brandfolder

Generated from [`src/catalogue/brandfolder.ts`](../../src/catalogue/brandfolder.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.smartsheet.com/api/brandfolder/guides/basics/authentication>
- Import: `import { brandfolder } from '0-integrations/catalogue/brandfolder'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://brandfolder.com/api/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own account: copy it from brandfolder.com/profile#integrations. It can do whatever your Brandfolder user can, deleting and inviting included. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.brandfolders.list(…)`

`GET /brandfolders` · [docs](<https://developers.smartsheet.com/api/brandfolder/openapi/brandfolders/list-brandfolders>)

Returns `{ data: { id: string; type?: string; attributes?: { name?: string; privacy?: string; slug?: string } }[] }`.

### `api.sections.list(…)`

`GET /brandfolders/{brandfolder_id}/sections` · [docs](<https://developers.smartsheet.com/api/brandfolder/openapi/sections/opidapiv4sectionsget>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `brandfolder_id` | path | `string` | yes |

Returns `{ data: { id: string; type?: string; attributes?: { name?: string; default_asset_type?: string; position?: integer } }[] }`.

### `api.sections.create(…)`

`POST /brandfolders/{brandfolder_id}/sections` · [docs](<https://developers.smartsheet.com/api/brandfolder/openapi/sections/opidapiv4brandfolderssectionsbybrandfolderidpost>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `brandfolder_id` | path | `string` | yes |  |
| `data` | body | `{ attributes: { name: string; default_asset_type: string } }` | yes | `default_asset_type` is GenericFile, Color, Font, ExternalMedium, Person, Press or Text; Brandfolder advises GenericFile for assets added through the API. |

Returns `{ data: { id: string; type?: string; attributes?: { name?: string; default_asset_type?: string; position?: integer } } }`.

### `api.assets.list(…)`

`GET /sections/{section_id}/assets` · [docs](<https://developers.smartsheet.com/api/brandfolder/openapi/assets/opidapiv4sectionsassetsbysectionidget>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `section_id` | path | `string` | yes |  |
| `per` | query | `integer` | no | Assets per page, 100 by default, at most 3000. |

Yields `{ id: string; type?: string; attributes?: { name?: string; description?: string; approved?: boolean } }`.

Paged (`page`), read with `for await`.

### `api.assets.get(…)`

`GET /assets/{asset_id}` · [docs](<https://developers.smartsheet.com/api/brandfolder/openapi/assets/opidapiv4assetsbyidget>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `asset_id` | path | `string` | yes |

Returns `{ data: { id: string; type?: string; attributes?: { name?: string; description?: string; approved?: boolean } } }`.
