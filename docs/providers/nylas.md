# Nylas

Generated from [`src/catalogue/nylas.ts`](../../src/catalogue/nylas.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.nylas.com/docs/v3/auth/hosted-oauth-accesstoken/>
- Import: `import { nylas } from '0-integrations/catalogue/nylas'`
- Categories: mail, calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v3/grants/me`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.nylas` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{apiHost}/v3/connect/auth`; the code is exchanged at `https://{apiHost}/v3/connect/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Nylas region | the app (pin it in `oauth.nylas.values`) | `api.us.nylas.com` | `api.us.nylas.com`, `api.eu.nylas.com` | The region your Nylas application was created in, which cannot change: api.us.nylas.com for the U.S., api.eu.nylas.com for Europe. |

- Redirect URI: `<baseUrl>/callback/nylas`.
- Scopes: none.
- Refresh: `https://{apiHost}/v3/connect/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.list(…)`

`GET /messages` · [docs](<https://developer.nylas.com/docs/reference/api/messages/get-messages/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `in` | query | `string` | no | A folder or label id. |
| `unread` | query | `boolean` | no |  |
| `thread_id` | query | `string` | no |  |
| `search_query_native` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; thread_id?: string; subject?: string; snippet?: string; date?: integer; unread?: boolean; folders?: string[]; from?: { name?: string; email?: string }[] }`.

Paged (`cursor`), read with `for await`.

### `api.messages.get(…)`

`GET /messages/{message_id}` · [docs](<https://developer.nylas.com/docs/reference/api/messages/get-messages-id/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `message_id` | path | `string` | yes |

Returns `{ data: { id: string; thread_id?: string; subject?: string; snippet?: string; date?: integer; unread?: boolean; folders?: string[]; from?: { name?: string; email?: string }[] } }` (or `null` on 404).

### `api.folders.list(…)`

`GET /folders` · [docs](<https://developer.nylas.com/docs/reference/api/folders/get-folder/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name?: string; parent_id?: string; system_folder?: boolean; total_count?: integer; unread_count?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.drafts.create(…)`

`POST /drafts` · [docs](<https://developer.nylas.com/docs/reference/api/drafts/post-draft/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `to` | body | `{ name?: string; email: string }[]` | no |
| `cc` | body | `{ name?: string; email: string }[]` | no |
| `bcc` | body | `{ name?: string; email: string }[]` | no |
| `subject` | body | `string` | no |
| `body` | body | `string` | no |
| `reply_to_message_id` | body | `string` | no |

Returns `{ data: { id: string; thread_id?: string; subject?: string } }`.

### `api.messages.create(…)`

`POST /messages/send` · [docs](<https://developer.nylas.com/docs/reference/api/messages/send-message/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | `{ name?: string; email?: string }[]` | no |  |
| `cc` | body | `{ name?: string; email?: string }[]` | no |  |
| `bcc` | body | `{ name?: string; email?: string }[]` | no |  |
| `subject` | body | `string` | no |  |
| `body` | body | `string` | no | HTML. |
| `reply_to_message_id` | body | `string` | no |  |
| `send_at` | body | `integer` | no | Unix seconds. |

Require at least one set: `to`; or `cc`; or `bcc`.

Returns `{ data: { id: string; thread_id?: string; subject?: string; snippet?: string; date?: integer; unread?: boolean; folders?: string[]; from?: { name?: string; email?: string }[] } }`.

### `api.calendars.list(…)`

`GET /calendars` · [docs](<https://developer.nylas.com/docs/reference/api/calendar/get-all-calendars/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name?: string; description?: string; is_primary?: boolean; read_only?: boolean; timezone?: string }`.

Paged (`cursor`), read with `for await`.

### `api.events.list(…)`

`GET /events` · [docs](<https://developer.nylas.com/docs/reference/api/events/get-all-events/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | query | `string` | yes | A calendar id, or `primary`. |
| `start` | query | `integer` | no | Unix seconds; now by default. |
| `end` | query | `integer` | no | Unix seconds; a month from now by default. |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; calendar_id?: string; title?: string; when?: { object?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }; participants?: unknown; description?: unknown; recurrence?: unknown; conferencing?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.events.get(…)`

`GET /events/{event_id}` · [docs](<https://developer.nylas.com/docs/reference/api/events/get-events-id/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | `string` | yes |  |
| `calendar_id` | query | `string` | yes | A calendar id, or `primary`. |

Returns `{ data: { id: string; calendar_id?: string; title?: string; when?: { object?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }; participants?: unknown; description?: unknown; recurrence?: unknown; conferencing?: unknown } }` (or `null` on 404).

### `api.events.create(…)`

`POST /events` · [docs](<https://developer.nylas.com/docs/reference/api/events/create-event/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | query | `string` | yes | A calendar id, or `primary`. |
| `notify_participants` | query | `boolean` | no | True by default; false asks to make the change without notifying participants. Microsoft refuses false (400); iCloud ignores the setting and notifies participants (an address registered with iCloud gets the event in its calendar instead of a notification). |
| `when` | body | `{ time?: integer; timezone?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }` | yes | One of: `time`; `start_time` and `end_time` (Unix seconds, zones optional); `date`; `start_date` and `end_date`. |
| `title` | body | `string` | no |  |
| `description` | body | `string` | no |  |
| `location` | body | `string` | no |  |
| `busy` | body | `boolean` | no |  |
| `participants` | body | `{ email: string; name?: string }[]` | no |  |
| `recurrence` | body | `string[]` | no | RRULE and EXDATE strings. |

Returns `{ data: { id: string; calendar_id?: string; title?: string; when?: { object?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }; participants?: unknown; description?: unknown; recurrence?: unknown; conferencing?: unknown } }`.

### `api.events.update(…)`

`PUT /events/{event_id}` · [docs](<https://developer.nylas.com/docs/reference/api/events/put-events-id/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | `string` | yes |  |
| `calendar_id` | query | `string` | yes | A calendar id, or `primary`. |
| `notify_participants` | query | `boolean` | no | True by default; false asks to make the change without notifying participants. Microsoft refuses false (400); iCloud ignores the setting and notifies participants (an address registered with iCloud gets the event in its calendar instead of a notification). |
| `when` | body | `{ time?: integer; timezone?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }` | no | One of: `time`; `start_time` and `end_time` (Unix seconds, zones optional); `date`; `start_date` and `end_date`. |
| `title` | body | `string` | no |  |
| `description` | body | `string` | no |  |
| `location` | body | `string` | no |  |
| `busy` | body | `boolean` | no |  |
| `participants` | body | `{ email: string; name?: string }[]` | no |  |
| `recurrence` | body | `string[]` | no | RRULE and EXDATE strings. |

Returns `{ data: { id: string; calendar_id?: string; title?: string; when?: { object?: string; start_time?: integer; end_time?: integer; start_timezone?: string; end_timezone?: string; date?: string; start_date?: string; end_date?: string }; participants?: unknown; description?: unknown; recurrence?: unknown; conferencing?: unknown } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-nylas-signature`.
Handshake echoes query `challenge` as text (unsigned).

Webhook endpoint: `<baseUrl>/webhooks/nylas`.
