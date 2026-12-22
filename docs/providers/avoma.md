# Avoma

Generated from [`src/catalogue/avoma.ts`](../../src/catalogue/avoma.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.avoma.com/api-integration-for-avoma>
- Import: `import { avoma } from '0-integrations/catalogue/avoma'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.avoma.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings, Organization, Developer (admins only): the whole key string, CLIENT\_KEY:CLIENT\_SECRET. A User key reads its user's meetings (with full access, everything that user can see, private ones included), an Organization key the organization's non-private ones. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /v1/meetings/` · [docs](<https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from_date` | query | `string` | no | Meetings started at or after this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `to_date` | query | `string` | no | Meetings started at or before this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `page_size` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ uuid: string; subject: string; state: string; start_at?: string; end_at?: string; created: string; modified: string; transcription_uuid?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.meetings.get(…)`

`GET /v1/meetings/{uuid}/` · [docs](<https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1{uuid}~1/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `uuid` | path | `string` | yes |

Returns `{ uuid: string; subject: string; state: string; start_at?: string; end_at?: string; created: string; modified: string; transcription_uuid?: string }` (or `null` on 404).

### `api.transcriptions.get(…)`

`GET /v1/transcriptions/{uuid}/` · [docs](<https://dev.avoma.com/#tag/Transcriptions/paths/~1v1~1transcriptions~1{uuid}~1/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `uuid` | path | `string` | yes |

Returns `{ uuid: string; meeting_uuid: string; transcription_vtt_url: string; speakers: unknown; transcript: unknown }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-avoma-signature`.

Webhook endpoint: `<baseUrl>/webhooks/avoma`.
