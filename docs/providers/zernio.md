# Zernio

Generated from [`src/catalogue/zernio.ts`](../../src/catalogue/zernio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.zernio.com/quickstart>
- Import: `import { zernio } from '0-integrations/catalogue/zernio'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://zernio.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zernio` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://zernio.com/oauth/authorize`; the code is exchanged at `https://zernio.com/api/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/zernio`.
- Scopes: `accounts:read`, `posts:write`.
- Refresh: `https://zernio.com/api/oauth/token`.
- Revoke: RFC 7009 at `https://zernio.com/api/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(zernio, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own workspace, from API keys in the dashboard (sk\_ followed by 64 hex characters): a key acts in the workspace that was active when you created it. A workspace without billing cannot write. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://docs.zernio.com/accounts/list-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profileId` | query | `string` | no |  |
| `platform` | query | `string` | no |  |
| `status` | query | `string` (`connected`, `disconnected`) | no |  |
| `limit` | query | `integer` | no | At most 500, the size of a page. |

Yields `{ _id: string; platform: string; profileId: unknown; username?: string; displayName?: string; profileUrl?: string; isActive: boolean }`.

Paged (`cursor`), read with `for await`.

### `api.posts.list(…)`

`GET /posts` · [docs](<https://docs.zernio.com/posts/list-posts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`draft`, `pending_approval`, `scheduled`, `publishing`, `published`, `partial`, `failed`, `cancelled`) | no |  |
| `profileId` | query | `string` | no |  |
| `accountId` | query | `string` | no |  |
| `sortBy` | query | `string` (`scheduled-desc`, `scheduled-asc`, `created-desc`, `created-asc`) | no | scheduled-desc by default. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ _id: string; title?: string; content?: string; status?: string; scheduledFor?: string; platforms?: unknown; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.posts.get(…)`

`GET /posts/{postId}` · [docs](<https://docs.zernio.com/posts/get-post>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `postId` | path | `string` | yes |

Returns `{ post: { _id: string; title?: string; content?: string; status?: string; scheduledFor?: string; platforms?: unknown; createdAt?: string; updatedAt?: string } }` (or `null` on 404).

### `api.posts.create(…)`

`POST /posts` · [docs](<https://docs.zernio.com/posts/create-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | `string` | no | Stored for reference only. |
| `content` | body | `string` | no | The post's text. |
| `platforms` | body | `{ platform: string; accountId: string; customContent?: string }[]` | no | The accounts the post is for: each `platform` and its account's `_id`. |
| `tags` | body | `string[]` | no |  |
| `isDraft` | body | `true` | yes |  |
| `profileId` | body | `string` | no | Files a draft with no platforms under this profile. |

Returns `{ post: { _id: string; title?: string; content?: string; status?: string; scheduledFor?: string; platforms?: unknown; createdAt?: string; updatedAt?: string } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-zernio-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/zernio`.
