# Whereby

Generated from [`src/catalogue/whereby.ts`](../../src/catalogue/whereby.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.whereby.com/getting-started/overview-of-whereby-embedded/initial-setup>
- Id: `whereby`, imported from `0-integrations/catalogue/whereby`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.whereby.dev/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | A Whereby Embedded key (Configure, API, Generate key; it may expire after 7, 30 or 90 days): Whereby Meetings has no API. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, 1 to 100. |

Yields each record: an object with `meetingId` (a string), `roomName?` (a string), `roomUrl` (a string), `startDate?` (a string), `endDate` (a string), `hostRoomUrl?` (a string), `viewerRoomUrl?` (a string).

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `meetingId` (a string), `roomName?` (a string), `roomUrl` (a string), `startDate?` (a string), `endDate` (a string), `hostRoomUrl?` (a string), `viewerRoomUrl?` (a string), or `null` when it is not found.

### `api.recordings.list(…)`

`GET /recordings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `roomName` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default, 1 to 100. |

Yields each record: an object with `recordingId` (a string), `roomSessionId` (a string), `filename` (a string), `startDate` (a string), `endDate` (a string), `sizeInMegaBytes` (a number).

Paged (`cursor`), read with `for await`.

### `api.meetings.create(…)`

`POST /meetings` · [docs](<https://docs.whereby.com/reference/whereby-rest-api-reference/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `endDate` | body | a string | yes | ISO 8601, UTC unless an offset is given. |
| `roomMode` | body | a string, one of `group`, `normal` | no | normal (the default) for up to 4 people. |
| `roomNamePrefix` | body | a string | no |  |
| `roomNamePattern` | body | a string, one of `uuid`, `human-short` | no |  |
| `isLocked` | body | a boolean | no |  |
| `fields` | body | a list, each a string | no | hostRoomUrl, viewerRoomUrl: links to include in the answer. |

Returns an object with `meetingId` (a string), `roomName?` (a string), `roomUrl` (a string), `startDate?` (a string), `endDate` (a string), `hostRoomUrl?` (a string), `viewerRoomUrl?` (a string).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `whereby-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/whereby`.
