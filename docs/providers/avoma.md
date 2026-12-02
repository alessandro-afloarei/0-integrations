# Avoma

Generated from [`src/catalogue/avoma.ts`](../../src/catalogue/avoma.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `avoma`, imported from `0-integrations/catalogue/avoma`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://help.avoma.com/api-integration-for-avoma
- Base URL: `https://api.avoma.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, Organization, Developer (admins only): the whole key string, CLIENT_KEY:CLIENT_SECRET. A User key reads its user's meetings (with full access, everything that user can see, private ones included), an Organization key the organization's non-private ones. |

```ts
import { avoma } from '0-integrations/catalogue/avoma';

// In integrations({ ... }):
entries: [avoma],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/avoma.
const api = await app.open(avoma, connectionId, owner);
const answer = await api?.meetings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `meetings.list`

`GET /v1/meetings/` · [docs](https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from_date` | query | a string | no | Meetings started at or after this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `to_date` | query | a string | no | Meetings started at or before this date-time (UTC, RFC 3339). The schema marks it required; the operation says a call with no filter answers all meetings. |
| `page_size` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `results` (a list, each an object with `uuid` (a string), `subject` (a string), `state` (a string), `start_at?` (a string), `end_at?` (a string), `created` (a string), `modified` (a string), `transcription_uuid?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `meetings.get`

`GET /v1/meetings/{uuid}/` · [docs](https://dev.avoma.com/#tag/Meetings/paths/~1v1~1meetings~1{uuid}~1/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `subject` (a string), `state` (a string), `start_at?` (a string), `end_at?` (a string), `created` (a string), `modified` (a string), `transcription_uuid?` (a string), or null when it is not found.

### `transcriptions.get`

`GET /v1/transcriptions/{uuid}/` · [docs](https://dev.avoma.com/#tag/Transcriptions/paths/~1v1~1transcriptions~1{uuid}~1/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `meeting_uuid` (a string), `transcription_vtt_url` (a string), `speakers` (any JSON value), `transcript` (any JSON value), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-avoma-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/avoma` once `webhooks: { secrets: { avoma: secret } }` holds the secret.
