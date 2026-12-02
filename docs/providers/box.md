# Box

Generated from [`src/catalogue/box.ts`](../../src/catalogue/box.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `box`, imported from `0-integrations/catalogue/box`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.box.com/guides/authentication/oauth2/without-sdk
- Base URL: `https://api.box.com/2.0`

## Sign-in

### OAuth 2

The person consents at `https://account.box.com/api/oauth2/authorize`; the code is exchanged at `https://api.box.com/oauth2/token`.

Before consenting, the person reads: “It can see all the files and folders you can reach in Box, but not download their content. A Box Admin or Co-Admin may have to enable the app first.”

- Scopes asked: `root_readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://api.box.com/oauth2/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.box.com/oauth2/revoke`, with the refresh token.

```ts
import { box } from '0-integrations/catalogue/box';

// In integrations({ ... }):
entries: [box],
oauth: { box: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/box; the person starts with a form posted to https://app.example.com/api/integrations/connect/box.
const api = await app.open(box, connectionId, owner);
const answer = await api?.items.list({ folder_id: …, usemarker: … });
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

`GET /folders/{folder_id}/items` · [docs](https://developer.box.com/reference/get-folders-id-items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | a string | yes | The folder's id; `0` is the root. |
| `usemarker` | query | `true` | yes | Pages by marker. |
| `limit` | query | an integer | no | At most 1000. |

Returns an object with `entries?` (a list, each an object with `id` (a string), `type` (a string), `name?` (a string), `etag?` (a string), `sha1?` (a string)).

Paged (`cursor`): a walk reads the records at `entries`.

### `files.get`

`GET /files/{file_id}` · [docs](https://developer.box.com/reference/get-files-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | a string | yes | The file's id, as its web address shows it. |

Returns an object with `id` (a string), `type` (a string), `name?` (a string), `size?` (an integer), `sha1?` (a string), `created_at?` (a string), `modified_at?` (a string), `parent?` (an object with `id` (a string)).

### `versions.list`

`GET /files/{file_id}/versions` · [docs](https://developer.box.com/reference/get-files-id-versions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `file_id` | path | a string | yes | The file's id, as its web address shows it. |
| `limit` | query | an integer | no | At most 1000. |
| `offset` | query | an integer | no | 0 by default; at most 10000. |

Returns an object with `total_count?` (an integer), `entries?` (a list, each an object with `id` (a string), `type` (a string), `sha1?` (a string), `name?` (a string), `size?` (an integer), `created_at?` (a string), `modified_at?` (a string), `version_number?` (a string)).

## Webhook

HMAC-SHA256 of `{body}{timestamp}`, base64, in the `box-signature-primary` header.
The timestamp, in the `box-delivery-timestamp` header, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/box` once `webhooks: { secrets: { box: secret } }` holds the secret.
