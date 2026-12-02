# MeetGeek

Generated from [`src/catalogue/meetgeek.ts`](../../src/catalogue/meetgeek.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.meetgeek.ai/api/getting-started/authorization>
- Id: `meetgeek`, imported from `0-integrations/catalogue/meetgeek`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.meetgeek.ai` | `api.meetgeek.ai`, `api-eu.meetgeek.ai`, `api-us.meetgeek.ai` | Where the account lives: api.meetgeek.ai or api-eu.meetgeek.ai for Europe, api-us.meetgeek.ai for the US. |
| `apiKey` | API key | the person, secret |  |  | From Integrations, the Public API card. Each region has its own key: use the one made in the region chosen above. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /v1/meetings` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | From 1 to 500. |

Yields each record: an object with `meeting_id` (a string), `timestamp_start_utc?` (a string), `timestamp_end_utc?` (a string).

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /v1/meetings/{meetingId}` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/meeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `meeting_id` (a string), `title?` (a string), `host_email?` (a string), `source?` (a string), `join_link?` (a string), `timestamp_start_utc?` (a string), `timestamp_end_utc?` (a string), `timezone?` (a string).

### `api.transcripts.get(…)`

`GET /v1/meetings/{meetingId}/transcript` · [docs](<https://docs.meetgeek.ai/api/api-reference/v1/transcript>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |
| `limit` | query | an integer | no | From 1 to 500. |

Yields each record: an object with `id` (an integer), `speaker?` (a string), `timestamp?` (a string), `transcript?` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-mg-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/meetgeek`.
