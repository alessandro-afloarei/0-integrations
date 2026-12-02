# Slite

Generated from [`src/catalogue/slite.ts`](../../src/catalogue/slite.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.slite.com/docs/getting-started>
- Id: `slite`, imported from `0-integrations/catalogue/slite`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.slite.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Make it under Settings, then API, with Create a new key; it is shown once. It reaches all your content. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.notes.list(…)`

`GET /notes` · [docs](<https://developers.slite.com/reference/listnotes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `parentNoteId` | query | a string | no |  |

Yields each record: an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).

Paged (`cursor`), read with `for await`.

### `api.notes.get(…)`

`GET /notes/{noteId}` · [docs](<https://developers.slite.com/reference/getnotebyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `noteId` | path | a string | yes |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).

### `api.notes.create(…)`

`POST /notes` · [docs](<https://developers.slite.com/reference/createnote>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `parentNoteId` | body | a string | no |  |
| `markdown` | body | a string | no |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).

### `api.notes.update(…)`

`PUT /notes/{noteId}` · [docs](<https://developers.slite.com/reference/updatenote>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `noteId` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `markdown` | body | a string | no |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).
