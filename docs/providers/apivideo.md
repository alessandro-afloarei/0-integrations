# api.video

Generated from [`src/catalogue/apivideo.ts`](../../src/catalogue/apivideo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.api.video/reference/authentication-guide>
- Import: `import { apivideo } from '0-integrations/catalogue/apivideo'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://ws.api.video`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Production API key | the user, secret | For your own account: the project's Production API key, under API Keys in the dashboard (a Production key needs a paid plan). It reaches every video of the project, and can also delete them. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.videos.list(…)`

`GET /videos` · [docs](<https://docs.api.video/reference/api/Videos>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | From 10 to 100, 25 by default. |

Yields `{ videoId: string; title?: string; description?: string; public?: boolean; createdAt?: string; updatedAt?: string; publishedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.videos.get(…)`

`GET /videos/{videoId}` · [docs](<https://docs.api.video/reference/api/Videos>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `videoId` | path | `string` | yes |

Returns `{ videoId: string; title?: string; description?: string; public?: boolean; createdAt?: string; updatedAt?: string; publishedAt?: string }`.

### `api.videos.create(…)`

`POST /videos` · [docs](<https://docs.api.video/reference/api/Videos>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | `string` | yes |  |
| `public` | body | `false` | yes | The video is private: each play session needs its own token. |
| `source` | body | `string` | yes | A video's URL for api.video to fetch, or the id of a video to copy. |
| `description` | body | `string` | no |  |

Returns `{ videoId: string; title?: string; description?: string; public?: boolean; createdAt?: string; updatedAt?: string; publishedAt?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-api-video-signature`.

Webhook endpoint: `<baseUrl>/webhooks/apivideo`.
