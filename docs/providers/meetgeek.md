# MeetGeek

Generated from [`src/catalogue/meetgeek.ts`](../../src/catalogue/meetgeek.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.meetgeek.ai/api/getting-started/authorization>
- Import: `import { meetgeek } from '0-integrations/catalogue/meetgeek'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.meetgeek.ai` | `api.meetgeek.ai`, `api-eu.meetgeek.ai`, `api-us.meetgeek.ai` | Where the account lives: api.meetgeek.ai or api-eu.meetgeek.ai for Europe, api-us.meetgeek.ai for the US. |
| `apiKey` | API key | the user, secret |  |  | From Integrations, the Public API card. Each region has its own key: use the one made in the region chosen above. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /v1/meetings` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | From 1 to 500. |

Yields `{ meeting_id: string; timestamp_start_utc?: string; timestamp_end_utc?: string }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /v1/meetings/{meetingId}` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/meeting>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ meeting_id: string; title?: string; host_email?: string; source?: string; join_link?: string; timestamp_start_utc?: string; timestamp_end_utc?: string; timezone?: string }`.

### `api.transcripts.get(…)`

`GET /v1/meetings/{meetingId}/transcript` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/transcript>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | `string` | yes |  |
| `limit` | query | `integer` | no | From 1 to 500. |

Yields `{ id: integer; speaker?: string; timestamp?: string; transcript?: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-mg-signature`.

Webhook endpoint: `<baseUrl>/webhooks/meetgeek`.
