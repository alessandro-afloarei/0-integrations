# Bunny Stream

Generated from [`src/catalogue/bunnystream.ts`](../../src/catalogue/bunnystream.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://bunny.net/docs/stream/authentication>
- Import: `import { bunnystream } from '0-integrations/catalogue/bunnystream'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://video.bunnycdn.com/library/{libraryId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `accesskey` header as `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `libraryId` | Library ID | the user | The video library's ID, a number, under Stream \> your library \> API. |
| `apiKey` | Stream API key | the user, secret | The library's Stream API key, under Stream \> your library \> API: each library has its own. The library's Read-Only API key is enough to list and read its videos and collections; making a collection needs the Stream API key, which can also update and delete every video. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.videos.list(…)`

`GET /videos` · [docs](<https://bunny.net/docs/api-reference/stream/manage-videos/list-videos>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | `integer` | no | 100 by default. |
| `collection` | query | `string` | no | A collection's ID: only its videos. |

Yields `{ guid: string; title?: string; dateUploaded?: string; length?: integer; status?: integer; storageSize?: integer; collectionId?: string; isPublic?: boolean }`.

Paged (`page`), read with `for await`.

### `api.videos.get(…)`

`GET /videos/{videoId}` · [docs](<https://bunny.net/docs/api-reference/stream/manage-videos/get-video>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `videoId` | path | `string` | yes |

Returns `{ guid: string; title?: string; dateUploaded?: string; length?: integer; status?: integer; storageSize?: integer; collectionId?: string; isPublic?: boolean }`.

### `api.collections.list(…)`

`GET /collections` · [docs](<https://bunny.net/docs/api-reference/stream/manage-collections/get-collection-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | `integer` | no | 100 by default. |

Yields `{ guid?: string; name?: string; videoCount?: integer; totalSize?: integer; videoLibraryId?: integer }`.

Paged (`page`), read with `for await`.

### `api.collections.create(…)`

`POST /collections` · [docs](<https://bunny.net/docs/api-reference/stream/manage-collections/create-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes | The collection's name, up to 255 characters. |

Returns `{ guid?: string; name?: string; videoCount?: integer; totalSize?: integer; videoLibraryId?: integer }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-bunnystream-signature`.
Deduped on body `EventId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/bunnystream`.
