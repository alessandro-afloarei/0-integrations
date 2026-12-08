# Mux

Generated from [`src/catalogue/mux.ts`](../../src/catalogue/mux.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.mux.com/docs/core/make-api-requests>
- Id: `mux`, imported from `0-integrations/catalogue/mux`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mux.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{tokenId}` and password `{tokenSecret}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `tokenId` | Access token ID | the person |  |  |  |
| `tokenSecret` | Access token secret | the person, secret |  |  | An access token of the environment to connect, made by an admin in Settings \> Access Tokens, with Mux Video Read and Write, which creating an asset or a direct upload needs and which can also delete assets; Read alone where the app only lists and reads assets. Mux lets a token go only to "your employees or other authorized agents": keep it on your server. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.assets.list(…)`

`GET /video/v1/assets` · [docs](<https://www.mux.com/docs/api-reference/video/assets/list-assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The page size, at most 100. |
| `upload_id` | query | a string | no | Only the asset made from this direct upload. |

Yields each record: an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string).

Paged (`cursor`), read with `for await`.

### `api.assets.get(…)`

`GET /video/v1/assets/{ASSET_ID}` · [docs](<https://www.mux.com/docs/api-reference/video/assets/get-asset>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ASSET_ID` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string)).

### `api.assets.create(…)`

`POST /video/v1/assets` · [docs](<https://www.mux.com/docs/api-reference/video/assets/create-asset>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inputs` | body | a list, each an object with `url` (a string) | yes | The file for Mux to download: one input whose `url` is its address. |
| `playback_policies` | body | a list, each `signed` | yes | `signed`: playing the asset needs a token the app signs. An empty list leaves it with no playback id: not playable. |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `created_at?` (a string), `duration?` (a number), `aspect_ratio?` (a string), `resolution_tier?` (a string), `upload_id?` (a string), `master_access?` (a string)).

### `api.uploads.create(…)`

`POST /video/v1/uploads` · [docs](<https://www.mux.com/docs/api-reference/video/direct-uploads/create-direct-upload>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cors_origin` | body | a string | yes | The origin of the browser that sends the file, for the URL's CORS headers. |

Returns an object with `data` (an object with `id` (a string), `url?` (a string), `status?` (a string), `timeout?` (an integer)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `mux-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/mux`.
