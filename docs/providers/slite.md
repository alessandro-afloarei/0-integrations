# Slite

Generated from [`src/catalogue/slite.ts`](../../src/catalogue/slite.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.slite.com/docs/getting-started>
- Import: `import { slite } from '0-integrations/catalogue/slite'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.slite.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Make it under Settings, then API, with Create a new key; it is shown once. It reaches all your content. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.notes.list(…)`

`GET /notes` · [docs](<https://developers.slite.com/reference/listnotes>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `parentNoteId` | query | `string` | no |

Yields `{ id: string; title: string; url: string; parentNoteId?: string; archivedAt?: string; reviewState?: string; createdAt: string; updatedAt: string }`.

Paged (`cursor`), read with `for await`.

### `api.notes.get(…)`

`GET /notes/{noteId}` · [docs](<https://developers.slite.com/reference/getnotebyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `noteId` | path | `string` | yes |

Returns `{ id: string; title: string; url: string; parentNoteId?: string; archivedAt?: string; reviewState?: string; createdAt: string; updatedAt: string }`.

### `api.notes.create(…)`

`POST /notes` · [docs](<https://developers.slite.com/reference/createnote>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `title` | body | `string` | yes |
| `parentNoteId` | body | `string` | no |
| `markdown` | body | `string` | no |

Returns `{ id: string; title: string; url: string; parentNoteId?: string; archivedAt?: string; reviewState?: string; createdAt: string; updatedAt: string }`.

### `api.notes.update(…)`

`PUT /notes/{noteId}` · [docs](<https://developers.slite.com/reference/updatenote>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `noteId` | path | `string` | yes |
| `title` | body | `string` | no |
| `markdown` | body | `string` | no |

Returns `{ id: string; title: string; url: string; parentNoteId?: string; archivedAt?: string; reviewState?: string; createdAt: string; updatedAt: string }`.
