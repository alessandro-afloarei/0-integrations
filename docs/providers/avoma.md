# Avoma

Generated from [`src/catalogue/avoma.ts`](../../src/catalogue/avoma.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://help.avoma.com/api-integration-for-avoma>
- Id: `avoma`, imported from `0-integrations/catalogue/avoma`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.avoma.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, Organization, Developer (admins only): the whole key string, CLIENT\_KEY:CLIENT\_SECRET. A User key reads its user's meetings (with full access, everything that user can see, private ones included), an Organization key the organization's non-private ones. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /v1/meetings/` · [docs](<https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from_date` | query | a string | no | Meetings started at or after this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `to_date` | query | a string | no | Meetings started at or before this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `page_size` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `uuid` (a string), `subject` (a string), `state` (a string), `start_at?` (a string), `end_at?` (a string), `created` (a string), `modified` (a string), `transcription_uuid?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.meetings.get(…)`

`GET /v1/meetings/{uuid}/` · [docs](<https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1{uuid}~1/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `subject` (a string), `state` (a string), `start_at?` (a string), `end_at?` (a string), `created` (a string), `modified` (a string), `transcription_uuid?` (a string), or `null` when it is not found.

### `api.transcriptions.get(…)`

`GET /v1/transcriptions/{uuid}/` · [docs](<https://dev.avoma.com/#tag/Transcriptions/paths/~1v1~1transcriptions~1{uuid}~1/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `meeting_uuid` (a string), `transcription_vtt_url` (a string), `speakers` (any JSON value), `transcript` (any JSON value), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-avoma-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/avoma`.
