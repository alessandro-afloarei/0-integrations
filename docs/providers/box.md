# Box

Generated from [`src/catalogue/box.ts`](../../src/catalogue/box.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.box.com/guides/authentication/oauth2/without-sdk>
- Id: `box`, imported from `0-integrations/catalogue/box`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.box.com/2.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.box` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://account.box.com/api/oauth2/authorize`; the code is exchanged at `https://api.box.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “It can see all the files and folders you can reach in Box, but not download their content. A Box Admin or Co-Admin may have to enable the app first.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/box`.
- Scopes asked: `root_readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://api.box.com/oauth2/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.box.com/oauth2/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.items.list(…)`

`GET /folders/{folder_id}/items` · [docs](<https://developer.box.com/reference/get-folders-id-items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | a string | yes | The folder's id; `0` is the root. |
| `usemarker` | query | `true` | yes | Pages by marker. |
| `limit` | query | an integer | no | At most 1000. |

Yields each record: an object with `id` (a string), `type` (a string), `name?` (a string), `etag?` (a string), `sha1?` (a string).

Paged (`cursor`), read with `for await`.

### `api.files.get(…)`

`GET /files/{file_id}` · [docs](<https://developer.box.com/reference/get-files-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | a string | yes | The file's id, as its web address shows it. |

Returns an object with `id` (a string), `type` (a string), `name?` (a string), `size?` (an integer), `sha1?` (a string), `created_at?` (a string), `modified_at?` (a string), `parent?` (an object with `id` (a string)).

### `api.versions.list(…)`

`GET /files/{file_id}/versions` · [docs](<https://developer.box.com/reference/get-files-id-versions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | a string | yes | The file's id, as its web address shows it. |
| `limit` | query | an integer | no | At most 1000. |
| `offset` | query | an integer | no | 0 by default; at most 10000. |

Returns an object with `total_count?` (an integer), `entries?` (a list, each an object with `id` (a string), `type` (a string), `sha1?` (a string), `name?` (a string), `size?` (an integer), `created_at?` (a string), `modified_at?` (a string), `version_number?` (a string)).

## Webhook

HMAC-SHA256 of `{body}{timestamp}`, base64, in the `box-signature-primary` header.
The timestamp, in the `box-delivery-timestamp` header, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/box`.
