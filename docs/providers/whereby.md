# Whereby

Generated from [`src/catalogue/whereby.ts`](../../src/catalogue/whereby.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.whereby.com/getting-started/overview-of-whereby-embedded/initial-setup>
- Import: `import { whereby } from '0-integrations/catalogue/whereby'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.whereby.dev/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | A Whereby Embedded key (Configure, API, Generate key; it may expire after 7, 30 or 90 days): Whereby Meetings has no API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, 1 to 100. |

Yields `{ meetingId: string; roomName?: string; roomUrl: string; startDate?: string; endDate: string; hostRoomUrl?: string; viewerRoomUrl?: string }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ meetingId: string; roomName?: string; roomUrl: string; startDate?: string; endDate: string; hostRoomUrl?: string; viewerRoomUrl?: string }` (or `null` on 404).

### `api.recordings.list(…)`

`GET /recordings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `roomName` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default, 1 to 100. |

Yields `{ recordingId: string; roomSessionId: string; filename: string; startDate: string; endDate: string; sizeInMegaBytes: number }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.create(…)`

`POST /meetings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `endDate` | body | `string` | yes | ISO 8601, UTC unless an offset is given. |
| `roomMode` | body | `string` (`group`, `normal`) | no | normal (the default) for up to 4 people. |
| `roomNamePrefix` | body | `string` | no |  |
| `roomNamePattern` | body | `string` (`uuid`, `human-short`) | no |  |
| `isLocked` | body | `boolean` | no |  |
| `fields` | body | `string[]` | no | hostRoomUrl, viewerRoomUrl: links to include in the answer. |

Returns `{ meetingId: string; roomName?: string; roomUrl: string; startDate?: string; endDate: string; hostRoomUrl?: string; viewerRoomUrl?: string }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `whereby-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/whereby`.
