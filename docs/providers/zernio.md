# Zernio

Generated from [`src/catalogue/zernio.ts`](../../src/catalogue/zernio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zernio`, imported from `0-integrations/catalogue/zernio`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.zernio.com/quickstart
- Base URL: `https://zernio.com/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://zernio.com/oauth/authorize`; the code is exchanged at `https://zernio.com/api/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own workspace, from API keys in the dashboard (sk_ followed by 64 hex characters): a key acts in the workspace that was active when you created it. A workspace without billing cannot write. |

- Scopes asked: `accounts:read`, `posts:write`.
- Refresh: a grant with a refresh token is refreshed at `https://zernio.com/api/oauth/token`.
- Revoke: RFC 7009 at `https://zernio.com/api/oauth/revoke`, the refresh token.

```ts
import { zernio } from '0-integrations/catalogue/zernio';

// In integrations({ ... }):
entries: [zernio],
oauth: { zernio: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/zernio; the person starts with a form posted to https://app.example.com/api/integrations/connect/zernio.
const api = await app.open(zernio, connectionId, owner);
const answer = await api?.accounts.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own workspace, from API keys in the dashboard (sk_ followed by 64 hex characters): a key acts in the workspace that was active when you created it. A workspace without billing cannot write. |

```ts
import { zernio } from '0-integrations/catalogue/zernio';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(zernio, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/zernio.
const api = await app.open(zernio, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /accounts` · [docs](https://docs.zernio.com/accounts/list-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profileId` | query | a string | no |  |
| `platform` | query | a string | no |  |
| `status` | query | a string, one of `connected`, `disconnected` | no |  |
| `limit` | query | an integer | no | At most 500, the size of a page. |

Returns an object with `accounts` (a list, each an object with `_id` (a string), `platform` (a string), `profileId` (any JSON value), `username?` (a string), `displayName?` (a string), `profileUrl?` (a string), `isActive` (a boolean)).

Paged (`cursor`): a walk reads the records at `accounts`.

### `posts.list`

`GET /posts` · [docs](https://docs.zernio.com/posts/list-posts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `draft`, `pending_approval`, `scheduled`, `publishing`, `published`, `partial`, `failed`, `cancelled` | no |  |
| `profileId` | query | a string | no |  |
| `accountId` | query | a string | no |  |
| `sortBy` | query | a string, one of `scheduled-desc`, `scheduled-asc`, `created-desc`, `created-asc` | no | scheduled-desc by default. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `posts` (a list, each an object with `_id` (a string), `title?` (a string), `content?` (a string), `status?` (a string), `scheduledFor?` (a string), `platforms?` (any JSON value), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`cursor`): a walk reads the records at `posts`.

### `posts.get`

`GET /posts/{postId}` · [docs](https://docs.zernio.com/posts/get-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `postId` | path | a string | yes |  |

Returns an object with `post` (an object with `_id` (a string), `title?` (a string), `content?` (a string), `status?` (a string), `scheduledFor?` (a string), `platforms?` (any JSON value), `createdAt?` (a string), `updatedAt?` (a string)), or null when it is not found.

### `posts.create`

`POST /posts` · [docs](https://docs.zernio.com/posts/create-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | no | Stored for reference only. |
| `content` | body | a string | no | The post's text. |
| `platforms` | body | a list, each an object with `platform` (a string), `accountId` (a string), `customContent?` (a string) | no | The accounts the post is for: each `platform` and its account's `_id`. |
| `tags` | body | a list, each a string | no |  |
| `isDraft` | body | `true` | yes |  |
| `profileId` | body | a string | no | Files a draft with no platforms under this profile. |

Returns an object with `post` (an object with `_id` (a string), `title?` (a string), `content?` (a string), `status?` (a string), `scheduledFor?` (a string), `platforms?` (any JSON value), `createdAt?` (a string), `updatedAt?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-zernio-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/zernio` once `webhooks: { secrets: { zernio: secret } }` holds the secret.
