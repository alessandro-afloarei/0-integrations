# Circleback

Generated from [`src/catalogue/circleback.ts`](../../src/catalogue/circleback.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://circleback.ai/docs/api>
- Import: `import { circleback } from '0-integrations/catalogue/circleback'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://circleback.ai/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings, API keys (cb\_…), shown once; it reads your Circleback account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://circleback.ai/docs/api/meetings/list-meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | `string` (`All`, `Mine`, `Shared`) | no | Mine by default. |
| `createdAtGte` | query | `string` | no |  |
| `createdAtLte` | query | `string` | no |  |
| `folderId` | query | `string` | no |  |

Yields `{ id: string; name?: string; createdAt: string; updatedAt: string; duration?: number; url?: string; recordingUrl?: string; notes?: unknown }`.

Paged (`linkHeader`), read with `for await`.

### `api.meetings.search(…)`

`GET /search` · [docs](<https://circleback.ai/docs/api/meetings/search-meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | `string` | no | Searched in meeting names and content. |

Yields `{ id: string; name?: string; createdAt: string; updatedAt: string; duration?: number; url?: string; recordingUrl?: string; notes?: unknown }`.

Paged (`linkHeader`), read with `for await`.

### `api.meetings.get(…)`

`GET /meeting/{meetingId}` · [docs](<https://circleback.ai/docs/api/meetings/get-meeting>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ id: string; name?: string; createdAt: string; updatedAt: string; duration?: number; url?: string; recordingUrl?: string; notes?: unknown }`.

### `api.transcripts.get(…)`

`GET /meeting/{meetingId}/transcript` · [docs](<https://circleback.ai/docs/api/meetings/get-meeting-transcript>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ speaker?: string; text: string; timestamp: number }[]`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/circleback`.
