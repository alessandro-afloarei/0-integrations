# Slite

Generated from [`src/catalogue/slite.ts`](../../src/catalogue/slite.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `slite`, imported from `0-integrations/catalogue/slite`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.slite.com/docs/getting-started
- Base URL: `https://api.slite.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Make it under Settings, then API, with Create a new key; it is shown once. It reaches all your content. |

```ts
import { slite } from '0-integrations/catalogue/slite';

// In integrations({ ... }):
entries: [slite],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/slite.
const api = await app.open(slite, connectionId, owner);
const answer = await api?.notes.list();
```

## Operations

A key ending in `?` may be missing or null.

### `notes.list`

`GET /notes` · [docs](https://developers.slite.com/reference/listnotes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `parentNoteId` | query | a string | no |  |

Returns an object with `notes` (a list, each an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string)).

Paged (`cursor`): a walk reads the records at `notes`.

### `notes.get`

`GET /notes/{noteId}` · [docs](https://developers.slite.com/reference/getnotebyid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `noteId` | path | a string | yes |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).

### `notes.create`

`POST /notes` · [docs](https://developers.slite.com/reference/createnote)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `parentNoteId` | body | a string | no |  |
| `markdown` | body | a string | no |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).

### `notes.update`

`PUT /notes/{noteId}` · [docs](https://developers.slite.com/reference/updatenote)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `noteId` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `markdown` | body | a string | no |  |

Returns an object with `id` (a string), `title` (a string), `url` (a string), `parentNoteId?` (a string), `archivedAt?` (a string), `reviewState?` (a string), `createdAt` (a string), `updatedAt` (a string).
