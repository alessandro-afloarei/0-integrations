# api.video

Generated from [`src/catalogue/apivideo.ts`](../../src/catalogue/apivideo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `apivideo`, imported from `0-integrations/catalogue/apivideo`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.api.video/reference/authentication-guide
- Base URL: `https://ws.api.video`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Production API key | the person, secret |  |  | For your own account: the project's Production API key, under API Keys in the dashboard (a Production key needs a paid plan). It reaches every video of the project, and can also delete them. |

```ts
import { apivideo } from '0-integrations/catalogue/apivideo';

// In integrations({ ... }):
entries: [apivideo],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/apivideo.
const api = await app.open(apivideo, connectionId, owner);
const answer = await api?.videos.list();
```

## Operations

A key ending in `?` may be missing or null.

### `videos.list`

`GET /videos` · [docs](https://docs.api.video/reference/api/Videos)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | From 10 to 100, 25 by default. |

Returns an object with `data` (a list, each an object with `videoId` (a string), `title?` (a string), `description?` (a string), `public?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string), `publishedAt?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `videos.get`

`GET /videos/{videoId}` · [docs](https://docs.api.video/reference/api/Videos)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `videoId` | path | a string | yes |  |

Returns an object with `videoId` (a string), `title?` (a string), `description?` (a string), `public?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string), `publishedAt?` (a string).

### `videos.create`

`POST /videos` · [docs](https://docs.api.video/reference/api/Videos)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `public` | body | `false` | yes | The video is private: each play session needs its own token. |
| `source` | body | a string | yes | A video's URL for api.video to fetch, or the id of a video to copy. |
| `description` | body | a string | no |  |

Returns an object with `videoId` (a string), `title?` (a string), `description?` (a string), `public?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string), `publishedAt?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-api-video-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/apivideo` once `webhooks: { secrets: { apivideo: secret } }` holds the secret.
