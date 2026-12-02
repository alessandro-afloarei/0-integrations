# Mux

Generated from [`src/catalogue/mux.ts`](../../src/catalogue/mux.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mux`, imported from `0-integrations/catalogue/mux`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.mux.com/docs/core/make-api-requests
- Base URL: `https://api.mux.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `tokenId` | Access token ID | the person |  |  |  |
| `tokenSecret` | Access token secret | the person, secret |  |  | An access token of the environment to connect, made by an admin in Settings > Access Tokens, with Mux Video Read and Write, which creating an asset or a direct upload needs and which can also delete assets; Read alone where the app only lists and reads assets. Mux lets a token go only to "your employees or other authorized agents": keep it on your server. |

```ts
import { mux } from '0-integrations/catalogue/mux';

// In integrations({ ... }):
entries: [mux],

// The person's form posts { secret: { tokenSecret }, values: { tokenId } } to https://app.example.com/api/integrations/connect/mux.
const api = await app.open(mux, connectionId, owner);
const answer = await api?.assets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `assets.list`

`GET /video/v1/assets` · [docs](https://www.mux.com/docs/api-reference/video/assets/list-assets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The page size, at most 100. |
| `upload_id` | query | a string | no | Only the asset made from this direct upload. |

Returns an object with `data` (a list, each an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `assets.get`

`GET /video/v1/assets/{ASSET_ID}` · [docs](https://www.mux.com/docs/api-reference/video/assets/get-asset)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ASSET_ID` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string)).

### `assets.create`

`POST /video/v1/assets` · [docs](https://www.mux.com/docs/api-reference/video/assets/create-asset)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inputs` | body | a list, each an object with `url` (a string) | yes | The file for Mux to download: one input whose `url` is its address. |
| `playback_policies` | body | a list, each `signed` | yes | `signed`: playing the asset needs a token the app signs. An empty list leaves it with no playback id: not playable. |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string)).

### `uploads.create`

`POST /video/v1/uploads` · [docs](https://www.mux.com/docs/api-reference/video/direct-uploads/create-direct-upload)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cors_origin` | body | a string | yes | The origin of the browser that sends the file, for the URL's CORS headers. |

Returns an object with `data` (an object with `id` (a string), `url?` (a string), `status?` (a string), `timeout?` (an integer)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `mux-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/mux` once `webhooks: { secrets: { mux: secret } }` holds the secret.
