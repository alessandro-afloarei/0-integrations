# Circleback

Generated from [`src/catalogue/circleback.ts`](../../src/catalogue/circleback.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `circleback`, imported from `0-integrations/catalogue/circleback`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://circleback.ai/docs/api
- Base URL: `https://circleback.ai/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, API keys (cb_…), shown once; it reads your Circleback account. |

```ts
import { circleback } from '0-integrations/catalogue/circleback';

// In integrations({ ... }):
entries: [circleback],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/circleback.
const api = await app.open(circleback, connectionId, owner);
const answer = await api?.meetings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `meetings.list`

`GET /meetings` · [docs](https://circleback.ai/docs/api/meetings/list-meetings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | a string, one of `All`, `Mine`, `Shared` | no | Mine by default. |
| `createdAtGte` | query | a string | no |  |
| `createdAtLte` | query | a string | no |  |
| `folderId` | query | a string | no |  |

Returns a list, each an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

Paged (`linkHeader`): a walk reads each answer.

### `meetings.search`

`GET /search` · [docs](https://circleback.ai/docs/api/meetings/search-meetings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | a string | no | Searched in meeting names and content. |

Returns a list, each an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

Paged (`linkHeader`): a walk reads each answer.

### `meetings.get`

`GET /meeting/{meetingId}` · [docs](https://circleback.ai/docs/api/meetings/get-meeting)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

### `transcripts.get`

`GET /meeting/{meetingId}/transcript` · [docs](https://circleback.ai/docs/api/meetings/get-meeting-transcript)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns a list, each an object with `speaker?` (a string), `text` (a string), `timestamp` (a number).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/circleback` once `webhooks: { secrets: { circleback: secret } }` holds the secret.
