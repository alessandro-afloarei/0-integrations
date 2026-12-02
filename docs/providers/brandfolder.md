# Brandfolder

Generated from [`src/catalogue/brandfolder.ts`](../../src/catalogue/brandfolder.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `brandfolder`, imported from `0-integrations/catalogue/brandfolder`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.smartsheet.com/api/brandfolder/guides/basics/authentication
- Base URL: `https://brandfolder.com/api/v4`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own account: copy it from brandfolder.com/profile#integrations. It can do whatever your Brandfolder user can, deleting and inviting included. |

```ts
import { brandfolder } from '0-integrations/catalogue/brandfolder';

// In integrations({ ... }):
entries: [brandfolder],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/brandfolder.
const api = await app.open(brandfolder, connectionId, owner);
const answer = await api?.brandfolders.list();
```

## Operations

A key ending in `?` may be missing or null.

### `brandfolders.list`

`GET /brandfolders` · [docs](https://developers.smartsheet.com/api/brandfolder/openapi/brandfolders/list-brandfolders)

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `privacy?` (a string), `slug?` (a string))).

### `sections.list`

`GET /brandfolders/{brandfolder_id}/sections` · [docs](https://developers.smartsheet.com/api/brandfolder/openapi/sections/opidapiv4sectionsget)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `brandfolder_id` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `default_asset_type?` (a string), `position?` (an integer))).

### `sections.create`

`POST /brandfolders/{brandfolder_id}/sections` · [docs](https://developers.smartsheet.com/api/brandfolder/openapi/sections/opidapiv4brandfolderssectionsbybrandfolderidpost)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `brandfolder_id` | path | a string | yes |  |
| `data` | body | an object with `attributes` (an object with `name` (a string), `default_asset_type` (a string)) | yes | `default_asset_type` is GenericFile, Color, Font, ExternalMedium, Person, Press or Text; Brandfolder advises GenericFile for assets added through the API. |

Returns an object with `data` (an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `default_asset_type?` (a string), `position?` (an integer))).

### `assets.list`

`GET /sections/{section_id}/assets` · [docs](https://developers.smartsheet.com/api/brandfolder/openapi/assets/opidapiv4sectionsassetsbysectionidget)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `section_id` | path | a string | yes |  |
| `per` | query | an integer | no | Assets per page, 100 by default, at most 3000. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `description?` (a string), `approved?` (a boolean))).

Paged (`page`): a walk reads the records at `data`.

### `assets.get`

`GET /assets/{asset_id}` · [docs](https://developers.smartsheet.com/api/brandfolder/openapi/assets/opidapiv4assetsbyidget)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `asset_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `description?` (a string), `approved?` (a boolean))).
