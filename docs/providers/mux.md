# Mux

Generated from [`src/catalogue/mux.ts`](../../src/catalogue/mux.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.mux.com/docs/core/make-api-requests>
- Import: `import { mux } from '0-integrations/catalogue/mux'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mux.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{tokenId}` and password `{tokenSecret}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `tokenId` | Access token ID | the user |  |
| `tokenSecret` | Access token secret | the user, secret | An access token of the environment to connect, made by an admin in Settings \> Access Tokens, with Mux Video Read and Write, which creating an asset or a direct upload needs and which can also delete assets; Read alone where the app only lists and reads assets. Mux lets a token go only to "your employees or other authorized agents": keep it on your server. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.assets.list(…)`

`GET /video/v1/assets` · [docs](<https://www.mux.com/docs/api-reference/video/assets/list-assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The page size, at most 100. |
| `upload_id` | query | `string` | no | Only the asset made from this direct upload. |

Yields `{ id: string; status?: string; created_at?: string; duration?: number; aspect_ratio?: string; resolution_tier?: string; upload_id?: string; master_access?: string }`.

Paged (`cursor`), read with `for await`.

### `api.assets.get(…)`

`GET /video/v1/assets/{ASSET_ID}` · [docs](<https://www.mux.com/docs/api-reference/video/assets/get-asset>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ASSET_ID` | path | `string` | yes |

Returns `{ data: { id: string; status?: string; created_at?: string; duration?: number; aspect_ratio?: string; resolution_tier?: string; upload_id?: string; master_access?: string } }`.

### `api.assets.create(…)`

`POST /video/v1/assets` · [docs](<https://www.mux.com/docs/api-reference/video/assets/create-asset>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inputs` | body | `{ url: string }[]` | yes | The file for Mux to download: one input whose `url` is its address. |
| `playback_policies` | body | `"signed"[]` | yes | `signed`: playing the asset needs a token the app signs. An empty list leaves it with no playback id: not playable. |

Returns `{ data: { id: string; status?: string; created_at?: string; duration?: number; aspect_ratio?: string; resolution_tier?: string; upload_id?: string; master_access?: string } }`.

### `api.uploads.create(…)`

`POST /video/v1/uploads` · [docs](<https://www.mux.com/docs/api-reference/video/direct-uploads/create-direct-upload>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cors_origin` | body | `string` | yes | The origin of the browser that sends the file, for the URL's CORS headers. |

Returns `{ data: { id: string; url?: string; status?: string; timeout?: integer } }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `mux-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/mux`.
