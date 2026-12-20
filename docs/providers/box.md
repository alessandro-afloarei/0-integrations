# Box

Generated from [`src/catalogue/box.ts`](../../src/catalogue/box.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.box.com/guides/authentication/oauth2/without-sdk>
- Import: `import { box } from '0-integrations/catalogue/box'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.box.com/2.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.box` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://account.box.com/api/oauth2/authorize`; the code is exchanged at `https://api.box.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It can see all the files and folders you can reach in Box, but not download their content. A Box Admin or Co-Admin may have to enable the app first.”

- Redirect URI: `<baseUrl>/callback/box`.
- Scopes: `root_readonly`.
- Refresh: `https://api.box.com/oauth2/token`.
- Revoke: client-authenticated `POST https://api.box.com/oauth2/revoke` with refresh token (`{clientId}` is the OAuth client id).

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

`GET /folders/{folder_id}/items` · [docs](<https://developer.box.com/reference/get-folders-id-items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | `string` | yes | The folder's id; `0` is the root. |
| `usemarker` | query | `"true"` | yes | Pages by marker. |
| `limit` | query | `integer` | no | At most 1000. |

Yields `{ id: string; type: string; name?: string; etag?: string; sha1?: string }`.

Paged (`cursor`), read with `for await`.

### `api.files.get(…)`

`GET /files/{file_id}` · [docs](<https://developer.box.com/reference/get-files-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | `string` | yes | The file's id, as its web address shows it. |

Returns `{ id: string; type: string; name?: string; size?: integer; sha1?: string; created_at?: string; modified_at?: string; parent?: { id: string } }`.

### `api.versions.list(…)`

`GET /files/{file_id}/versions` · [docs](<https://developer.box.com/reference/get-files-id-versions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | `string` | yes | The file's id, as its web address shows it. |
| `limit` | query | `integer` | no | At most 1000. |
| `offset` | query | `integer` | no | 0 by default; at most 10000. |

Returns `{ total_count?: integer; entries?: { id: string; type: string; sha1?: string; name?: string; size?: integer; created_at?: string; modified_at?: string; version_number?: string }[] }`.

## Webhook

HMAC-SHA256 of `{body}{timestamp}` (base64) in `box-signature-primary`.
Timestamp in `box-delivery-timestamp` (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/box`.
