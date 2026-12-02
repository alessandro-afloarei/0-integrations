# Nylas

Generated from [`src/catalogue/nylas.ts`](../../src/catalogue/nylas.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `nylas`, imported from `0-integrations/catalogue/nylas`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.nylas.com/docs/v3/auth/hosted-oauth-accesstoken/
- Base URL: `https://{apiHost}/v3/grants/me`

## Sign-in

### OAuth 2

The person consents at `https://{apiHost}/v3/connect/auth`; the code is exchanged at `https://{apiHost}/v3/connect/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Nylas region | the app | `api.us.nylas.com` | `api.us.nylas.com`, `api.eu.nylas.com` | The region your Nylas application was created in, which cannot change: api.us.nylas.com for the U.S., api.eu.nylas.com for Europe. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://{apiHost}/v3/connect/token`.
- Revoke: none declared.

```ts
import { nylas } from '0-integrations/catalogue/nylas';

// In integrations({ ... }):
entries: [nylas],
oauth: { nylas: { client: { clientId, clientSecret }, values: { apiHost: "api.us.nylas.com" } } },

// Redirect URI: https://app.example.com/api/integrations/callback/nylas; the person starts with a form posted to https://app.example.com/api/integrations/connect/nylas.
const api = await app.open(nylas, connectionId, owner);
const answer = await api?.messages.list();
```

## Operations

A key ending in `?` may be missing or null.

### `messages.list`

`GET /messages` · [docs](https://developer.nylas.com/docs/reference/api/messages/get-messages/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `in` | query | a string | no | A folder or label id. |
| `unread` | query | a boolean | no |  |
| `thread_id` | query | a string | no |  |
| `search_query_native` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `thread_id?` (a string), `subject?` (a string), `snippet?` (a string), `date?` (an integer), `unread?` (a boolean), `folders?` (a list, each a string), `from?` (a list, each an object with `name?` (a string), `email?` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

### `messages.get`

`GET /messages/{message_id}` · [docs](https://developer.nylas.com/docs/reference/api/messages/get-messages-id/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `message_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `thread_id?` (a string), `subject?` (a string), `snippet?` (a string), `date?` (an integer), `unread?` (a boolean), `folders?` (a list, each a string), `from?` (a list, each an object with `name?` (a string), `email?` (a string))), or null when it is not found.

### `folders.list`

`GET /folders` · [docs](https://developer.nylas.com/docs/reference/api/folders/get-folder/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `parent_id?` (a string), `system_folder?` (a boolean), `total_count?` (an integer), `unread_count?` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `drafts.create`

`POST /drafts` · [docs](https://developer.nylas.com/docs/reference/api/drafts/post-draft/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | a list, each an object with `name?` (a string), `email` (a string) | no |  |
| `cc` | body | a list, each an object with `name?` (a string), `email` (a string) | no |  |
| `bcc` | body | a list, each an object with `name?` (a string), `email` (a string) | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | no |  |
| `reply_to_message_id` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `thread_id?` (a string), `subject?` (a string)).

### `messages.create`

`POST /messages/send` · [docs](https://developer.nylas.com/docs/reference/api/messages/send-message/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | a list, each an object with `name?` (a string), `email?` (a string) | no |  |
| `cc` | body | a list, each an object with `name?` (a string), `email?` (a string) | no |  |
| `bcc` | body | a list, each an object with `name?` (a string), `email?` (a string) | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | no | HTML. |
| `reply_to_message_id` | body | a string | no |  |
| `send_at` | body | an integer | no | Unix seconds. |

Give every argument of at least one set: `to`; or `cc`; or `bcc`.

Returns an object with `data` (an object with `id` (a string), `thread_id?` (a string), `subject?` (a string), `snippet?` (a string), `date?` (an integer), `unread?` (a boolean), `folders?` (a list, each a string), `from?` (a list, each an object with `name?` (a string), `email?` (a string))).

### `calendars.list`

`GET /calendars` · [docs](https://developer.nylas.com/docs/reference/api/calendar/get-all-calendars/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `is_primary?` (a boolean), `read_only?` (a boolean), `timezone?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `events.list`

`GET /events` · [docs](https://developer.nylas.com/docs/reference/api/events/get-all-events/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | query | a string | yes | A calendar id, or `primary`. |
| `start` | query | an integer | no | Unix seconds; now by default. |
| `end` | query | an integer | no | Unix seconds; a month from now by default. |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `calendar_id?` (a string), `title?` (a string), `when?` (an object with `object?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string)), `participants?` (any JSON value), `description?` (any JSON value), `recurrence?` (any JSON value), `conferencing?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `data`.

### `events.get`

`GET /events/{event_id}` · [docs](https://developer.nylas.com/docs/reference/api/events/get-events-id/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | a string | yes |  |
| `calendar_id` | query | a string | yes | A calendar id, or `primary`. |

Returns an object with `data` (an object with `id` (a string), `calendar_id?` (a string), `title?` (a string), `when?` (an object with `object?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string)), `participants?` (any JSON value), `description?` (any JSON value), `recurrence?` (any JSON value), `conferencing?` (any JSON value)), or null when it is not found.

### `events.create`

`POST /events` · [docs](https://developer.nylas.com/docs/reference/api/events/create-event/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | query | a string | yes | A calendar id, or `primary`. |
| `notify_participants` | query | a boolean | no | True by default; false asks to make the change without notifying participants. Microsoft refuses false (400); iCloud ignores the setting and notifies participants (an address registered with iCloud gets the event in its calendar instead of a notification). |
| `when` | body | an object with `time?` (an integer), `timezone?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string) | yes | One of: `time`; `start_time` and `end_time` (Unix seconds, zones optional); `date`; `start_date` and `end_date`. |
| `title` | body | a string | no |  |
| `description` | body | a string | no |  |
| `location` | body | a string | no |  |
| `busy` | body | a boolean | no |  |
| `participants` | body | a list, each an object with `email` (a string), `name?` (a string) | no |  |
| `recurrence` | body | a list, each a string | no | RRULE and EXDATE strings. |

Returns an object with `data` (an object with `id` (a string), `calendar_id?` (a string), `title?` (a string), `when?` (an object with `object?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string)), `participants?` (any JSON value), `description?` (any JSON value), `recurrence?` (any JSON value), `conferencing?` (any JSON value)).

### `events.update`

`PUT /events/{event_id}` · [docs](https://developer.nylas.com/docs/reference/api/events/put-events-id/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | a string | yes |  |
| `calendar_id` | query | a string | yes | A calendar id, or `primary`. |
| `notify_participants` | query | a boolean | no | True by default; false asks to make the change without notifying participants. Microsoft refuses false (400); iCloud ignores the setting and notifies participants (an address registered with iCloud gets the event in its calendar instead of a notification). |
| `when` | body | an object with `time?` (an integer), `timezone?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string) | no | One of: `time`; `start_time` and `end_time` (Unix seconds, zones optional); `date`; `start_date` and `end_date`. |
| `title` | body | a string | no |  |
| `description` | body | a string | no |  |
| `location` | body | a string | no |  |
| `busy` | body | a boolean | no |  |
| `participants` | body | a list, each an object with `email` (a string), `name?` (a string) | no |  |
| `recurrence` | body | a list, each a string | no | RRULE and EXDATE strings. |

Returns an object with `data` (an object with `id` (a string), `calendar_id?` (a string), `title?` (a string), `when?` (an object with `object?` (a string), `start_time?` (an integer), `end_time?` (an integer), `start_timezone?` (a string), `end_timezone?` (a string), `date?` (a string), `start_date?` (a string), `end_date?` (a string)), `participants?` (any JSON value), `description?` (any JSON value), `recurrence?` (any JSON value), `conferencing?` (any JSON value)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-nylas-signature` header.
A handshake is answered with the `challenge` query parameter as text; it carries no signature.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/nylas` once `webhooks: { secrets: { nylas: secret } }` holds the secret.
