# Cloudinary

Generated from [`src/catalogue/cloudinary.ts`](../../src/catalogue/cloudinary.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://cloudinary.com/documentation/admin_api#overview>
- Import: `import { cloudinary } from '0-integrations/catalogue/cloudinary'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1_1/{cloudName}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `{apiSecret}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data center | the user | `api.cloudinary.com` | `api.cloudinary.com`, `api-eu.cloudinary.com`, `api-ap.cloudinary.com` | The US by default; an Enterprise account set up in the EU or Asia Pacific uses its own. |
| `cloudName` | Cloud name | the user |  |  | The product environment's cloud name, on the API Keys page of the Console Settings. |
| `apiKey` | API key | the user |  |  | A key of the product environment, not its root key (which has full administrative permissions). Custom roles are Enterprise only: there, give it one with only View all folders and assets and Create folders in all locations. On other plans the narrowest system role that creates folders is the legacy Editor ("All legacy Contributor permissions, plus moderate, delete, and download all assets, and create folders"), which also moves, renames and overwrites assets and changes their access control. |
| `apiSecret` | API secret | the user, secret |  |  | The secret paired with that key. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.resources.list(…)`

`GET /resources/{resourceType}/{type}` · [docs](<https://cloudinary.com/documentation/admin_api#get_resources>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resourceType` | path | `string` (`image`, `raw`, `video`) | yes | `video` also holds audio. |
| `type` | path | `string` (`upload`, `private`, `authenticated`) | yes | The delivery type. |
| `prefix` | query | `string` | no | Public ids starting with it, sorted by public id. |
| `max_results` | query | `integer` | no | Up to 500, 10 by default. |

Yields `{ asset_id: string; public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: integer; created_at?: string; asset_folder?: string }`.

Paged (`cursor`), read with `for await`.

### `api.resources.get(…)`

`GET /resources/{assetId}` · [docs](<https://cloudinary.com/documentation/admin_api#get_details_of_a_single_resource_by_asset_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assetId` | path | `string` | yes | The immutable asset id. |

Returns `{ asset_id: string; public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: integer; created_at?: string; asset_folder?: string }`.

### `api.folders.list(…)`

`GET /folders` · [docs](<https://cloudinary.com/documentation/admin_api#get_root_folders>)

Returns `{ folders: { external_id?: string; name?: string; path?: string }[]; total_count?: integer }`.

### `api.usage.get(…)`

`GET /usage` · [docs](<https://cloudinary.com/documentation/admin_api#get_product_environment_usage_details>)

Returns `{ plan?: string; last_updated?: string; storage?: { usage?: integer; limit?: integer }; bandwidth?: { usage?: integer; limit?: integer }; requests?: integer; resources?: integer; derived_resources?: integer }`.

### `api.folders.create(…)`

`POST /folders/{folder}` · [docs](<https://cloudinary.com/documentation/admin_api#create_folder>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder` | path, `/`-joined segments | `string` | yes | The full path of the new folder, such as `product/test`. |

Returns `{ success?: boolean; path?: string; name?: string }`.
