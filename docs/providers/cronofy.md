# Cronofy

Generated from [`src/catalogue/cronofy.ts`](../../src/catalogue/cronofy.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.cronofy.com/api-reference/authorization/individual-connect/request-authorization/>
- Import: `import { cronofy } from '0-integrations/catalogue/cronofy'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.cronofy` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{appHost}/oauth/authorize`; the code is exchanged at `https://{apiHost}/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data centre | the app (pin it in `oauth.cronofy.values`) | `api.cronofy.com` | `api-au.cronofy.com`, `api-ca.cronofy.com`, `api-de.cronofy.com`, `api-sg.cronofy.com`, `api-uk.cronofy.com`, `api.cronofy.com` | The data centre of the app's Cronofy developer account, which the app sets: Australia api-au.cronofy.com, Canada api-ca.cronofy.com, Germany api-de.cronofy.com, Singapore api-sg.cronofy.com, United Kingdom api-uk.cronofy.com or United States api.cronofy.com. Cronofy's data centres operate as entirely separate instances, and developer accounts need to be created for each data centre an app uses: the app registers a client in each one and passes the client of the data centre set here. |

- `{appHost}`: host from `apiHost` (`api-au.cronofy.com` → `app-au.cronofy.com`, `api-ca.cronofy.com` → `app-ca.cronofy.com`, `api-de.cronofy.com` → `app-de.cronofy.com`, `api-sg.cronofy.com` → `app-sg.cronofy.com`, `api-uk.cronofy.com` → `app-uk.cronofy.com`, `api.cronofy.com` → `app.cronofy.com`).

Before consenting, the user reads: “Connects calendars through the Cronofy data centre the app uses: its six data centres operate as entirely separate instances, and no personally identifiable information flows between them. The app reads the events of every connected calendar, creates events and changes the events it created; whatever the app asks, Cronofy asks the calendar provider for full access to the calendar account.”

- Redirect URI: `<baseUrl>/callback/cronofy`.
- Scopes: `read_events`, `create_event`.
- Refresh: `https://{apiHost}/oauth/token`.
- Revoke: RFC 7009 at `https://{apiHost}/oauth/token/revoke`, sending refresh token, else access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.calendars.list(…)`

`GET /v1/calendars` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendars/list-calendars/>)

Returns `{ calendars: { calendar_id: string; calendar_name?: string; profile_id?: string; profile_name?: string; provider_name?: string; calendar_readonly?: boolean; calendar_deleted?: boolean; calendar_primary?: boolean }[] }`.

### `api.events.list(…)`

`GET /v1/events` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendar-events/read-events/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `tzid` | query | `string` | yes | An IANA time zone, such as Europe/Paris. |
| `from` | query | `string` | no | The first day, within the last 42 days (the default). |
| `to` | query | `string` | no | The day after the last, at most 201 days ahead (the default). |
| `calendar_ids[]` | query | `string` | no | One calendar; all of them when left out. |
| `include_managed` | query | `boolean` | no | Also the events the app manages (left out by default). |
| `only_managed` | query | `boolean` | no | Only the events the app manages. |
| `last_modified` | query | `string` | no | Only events changed in the calendar since this time. |
| `include_deleted` | query | `boolean` | no |  |

Yields `{ event_uid: string; calendar_id?: string; summary?: string; start?: string; end?: string; status?: string; event_id?: string; updated?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.events.create(…)`

`POST /v1/calendars/{calendar_id}/events` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendar-events/upsert-event/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | path | `string` | yes | A calendar that is not read-only or deleted. |
| `event_id` | body | `string` | yes | The app's own id for the event. |
| `summary` | body | `string` | yes | Up to 1024 characters. |
| `start` | body | `string` | yes | A time in UTC, or a date for an all-day event. |
| `end` | body | `string` | yes | Exclusive: a time when start is a time, a date when it is a date. |
| `tzid` | body | `string` | yes | The event's IANA time zone. |
| `description` | body | `string` | no | Plain text, up to 4096 characters; left out, kept on an update. |
| `location` | body | `{ description: string }` | no |  |
| `transparency` | body | `string` (`opaque`, `transparent`) | no |  |

Returns provider response as-is (or `null` when empty).

## Webhook

HMAC-SHA256 of the raw body (base64) in `cronofy-hmac-sha256`, any `,`-separated piece.

Webhook endpoint: `<baseUrl>/webhooks/cronofy`.
