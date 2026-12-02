# Cloudinary

Generated from [`src/catalogue/cloudinary.ts`](../../src/catalogue/cloudinary.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `cloudinary`, imported from `0-integrations/catalogue/cloudinary`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://cloudinary.com/documentation/admin_api#overview
- Base URL: `https://{apiHost}/v1_1/{cloudName}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data center | the person | `api.cloudinary.com` | `api.cloudinary.com`, `api-eu.cloudinary.com`, `api-ap.cloudinary.com` | The US by default; an Enterprise account set up in the EU or Asia Pacific uses its own. |
| `cloudName` | Cloud name | the person |  |  | The product environment's cloud name, on the API Keys page of the Console Settings. |
| `apiKey` | API key | the person |  |  | A key of the product environment, not its root key (which has full administrative permissions). Custom roles are Enterprise only: there, give it one with only View all folders and assets and Create folders in all locations. On other plans the narrowest system role that creates folders is the legacy Editor ("All legacy Contributor permissions, plus moderate, delete, and download all assets, and create folders"), which also moves, renames and overwrites assets and changes their access control. |
| `apiSecret` | API secret | the person, secret |  |  | The secret paired with that key. |

```ts
import { cloudinary } from '0-integrations/catalogue/cloudinary';

// In integrations({ ... }):
entries: [cloudinary],

// The person's form posts { secret: { apiSecret }, values: { apiHost, cloudName, apiKey } } to https://app.example.com/api/integrations/connect/cloudinary.
const api = await app.open(cloudinary, connectionId, owner);
const answer = await api?.resources.list({ resourceType: …, type: … });
```

## Operations

A key ending in `?` may be missing or null.

### `resources.list`

`GET /resources/{resourceType}/{type}` · [docs](https://cloudinary.com/documentation/admin_api#get_resources)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resourceType` | path | a string, one of `image`, `raw`, `video` | yes | `video` also holds audio. |
| `type` | path | a string, one of `upload`, `private`, `authenticated` | yes | The delivery type. |
| `prefix` | query | a string | no | Public ids starting with it, sorted by public id. |
| `max_results` | query | an integer | no | Up to 500, 10 by default. |

Returns an object with `resources` (a list, each an object with `asset_id` (a string), `public_id?` (a string), `resource_type?` (a string), `type?` (a string), `format?` (a string), `bytes?` (an integer), `created_at?` (a string), `asset_folder?` (a string)).

Paged (`cursor`): a walk reads the records at `resources`.

### `resources.get`

`GET /resources/{assetId}` · [docs](https://cloudinary.com/documentation/admin_api#get_details_of_a_single_resource_by_asset_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assetId` | path | a string | yes | The immutable asset id. |

Returns an object with `asset_id` (a string), `public_id?` (a string), `resource_type?` (a string), `type?` (a string), `format?` (a string), `bytes?` (an integer), `created_at?` (a string), `asset_folder?` (a string).

### `folders.list`

`GET /folders` · [docs](https://cloudinary.com/documentation/admin_api#get_root_folders)

Returns an object with `folders` (a list, each an object with `external_id?` (a string), `name?` (a string), `path?` (a string)), `total_count?` (an integer).

### `usage.get`

`GET /usage` · [docs](https://cloudinary.com/documentation/admin_api#get_product_environment_usage_details)

Returns an object with `plan?` (a string), `last_updated?` (a string), `storage?` (an object with `usage?` (an integer), `limit?` (an integer)), `bandwidth?` (an object with `usage?` (an integer), `limit?` (an integer)), `requests?` (an integer), `resources?` (an integer), `derived_resources?` (an integer).

### `folders.create`

`POST /folders/{folder}` · [docs](https://cloudinary.com/documentation/admin_api#create_folder)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder` | path | a string | yes | The full path of the new folder, such as `product/test`. |

Returns an object with `success?` (a boolean), `path?` (a string), `name?` (a string).
