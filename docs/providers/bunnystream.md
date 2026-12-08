# Bunny Stream

Generated from [`src/catalogue/bunnystream.ts`](../../src/catalogue/bunnystream.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://bunny.net/docs/stream/authentication>
- Id: `bunnystream`, imported from `0-integrations/catalogue/bunnystream`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://video.bunnycdn.com/library/{libraryId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `accesskey` header as `{apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `libraryId` | Library ID | the person |  |  | The video library's ID, a number, under Stream \> your library \> API. |
| `apiKey` | Stream API key | the person, secret |  |  | The library's Stream API key, under Stream \> your library \> API: each library has its own. The library's Read-Only API key is enough to list and read its videos and collections; making a collection needs the Stream API key, which can also update and delete every video. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.videos.list(…)`

`GET /videos` · [docs](<https://bunny.net/docs/api-reference/stream/manage-videos/list-videos>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | an integer | no | 100 by default. |
| `collection` | query | a string | no | A collection's ID: only its videos. |

Yields each record: an object with `guid` (a string), `title?` (a string), `dateUploaded?` (a string), `length?` (an integer), `status?` (an integer), `storageSize?` (an integer), `collectionId?` (a string), `isPublic?` (a boolean).

Paged (`page`), read with `for await`.

### `api.videos.get(…)`

`GET /videos/{videoId}` · [docs](<https://bunny.net/docs/api-reference/stream/manage-videos/get-video>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `videoId` | path | a string | yes |  |

Returns an object with `guid` (a string), `title?` (a string), `dateUploaded?` (a string), `length?` (an integer), `status?` (an integer), `storageSize?` (an integer), `collectionId?` (a string), `isPublic?` (a boolean).

### `api.collections.list(…)`

`GET /collections` · [docs](<https://bunny.net/docs/api-reference/stream/manage-collections/get-collection-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | an integer | no | 100 by default. |

Yields each record: an object with `guid?` (a string), `name?` (a string), `videoCount?` (an integer), `totalSize?` (an integer), `videoLibraryId?` (an integer).

Paged (`page`), read with `for await`.

### `api.collections.create(…)`

`POST /collections` · [docs](<https://bunny.net/docs/api-reference/stream/manage-collections/create-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes | The collection's name, up to 255 characters. |

Returns an object with `guid?` (a string), `name?` (a string), `videoCount?` (an integer), `totalSize?` (an integer), `videoLibraryId?` (an integer).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-bunnystream-signature` header.
Each delivery is deduped on the body's `EventId`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/bunnystream`.
