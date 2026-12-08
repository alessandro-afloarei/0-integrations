# Zernio

Generated from [`src/catalogue/zernio.ts`](../../src/catalogue/zernio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.zernio.com/quickstart>
- Id: `zernio`, imported from `0-integrations/catalogue/zernio`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://zernio.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zernio` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://zernio.com/oauth/authorize`; the code is exchanged at `https://zernio.com/api/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zernio`.
- Scopes asked: `accounts:read`, `posts:write`.
- Refresh: a grant with a refresh token is refreshed at `https://zernio.com/api/oauth/token`.
- Revoke: RFC 7009 at `https://zernio.com/api/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(zernio, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own workspace, from API keys in the dashboard (sk\_ followed by 64 hex characters): a key acts in the workspace that was active when you created it. A workspace without billing cannot write. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://docs.zernio.com/accounts/list-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profileId` | query | a string | no |  |
| `platform` | query | a string | no |  |
| `status` | query | a string, one of `connected`, `disconnected` | no |  |
| `limit` | query | an integer | no | At most 500, the size of a page. |

Yields each record: an object with `_id` (a string), `platform` (a string), `profileId` (any JSON value), `username?` (a string), `displayName?` (a string), `profileUrl?` (a string), `isActive` (a boolean).

Paged (`cursor`), read with `for await`.

### `api.posts.list(…)`

`GET /posts` · [docs](<https://docs.zernio.com/posts/list-posts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `draft`, `pending_approval`, `scheduled`, `publishing`, `published`, `partial`, `failed`, `cancelled` | no |  |
| `profileId` | query | a string | no |  |
| `accountId` | query | a string | no |  |
| `sortBy` | query | a string, one of `scheduled-desc`, `scheduled-asc`, `created-desc`, `created-asc` | no | scheduled-desc by default. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Yields each record: an object with `_id` (a string), `title?` (a string), `content?` (a string), `status?` (a string), `scheduledFor?` (a string), `platforms?` (any JSON value), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.posts.get(…)`

`GET /posts/{postId}` · [docs](<https://docs.zernio.com/posts/get-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `postId` | path | a string | yes |  |

Returns an object with `post` (an object with `_id` (a string), `title?` (a string), `content?` (a string), `status?` (a string), `scheduledFor?` (a string), `platforms?` (any JSON value), `createdAt?` (a string), `updatedAt?` (a string)), or `null` when it is not found.

### `api.posts.create(…)`

`POST /posts` · [docs](<https://docs.zernio.com/posts/create-post>)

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
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/zernio`.
