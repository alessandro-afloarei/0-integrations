# Cronofy

Generated from [`src/catalogue/cronofy.ts`](../../src/catalogue/cronofy.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.cronofy.com/api-reference/authorization/individual-connect/request-authorization/>
- Id: `cronofy`, imported from `0-integrations/catalogue/cronofy`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.cronofy` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{appHost}/oauth/authorize`; the code is exchanged at `https://{apiHost}/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data centre | the app (pin it in `oauth.cronofy.values`) | `api.cronofy.com` | `api-au.cronofy.com`, `api-ca.cronofy.com`, `api-de.cronofy.com`, `api-sg.cronofy.com`, `api-uk.cronofy.com`, `api.cronofy.com` | The data centre of the app's Cronofy developer account, which the app sets: Australia api-au.cronofy.com, Canada api-ca.cronofy.com, Germany api-de.cronofy.com, Singapore api-sg.cronofy.com, United Kingdom api-uk.cronofy.com or United States api.cronofy.com. Cronofy's data centres operate as entirely separate instances, and developer accounts need to be created for each data centre an app uses: the app registers a client in each one and passes the client of the data centre set here. |

- `{appHost}`: the host the `apiHost` choice gives: `api-au.cronofy.com` gives `app-au.cronofy.com`, `api-ca.cronofy.com` gives `app-ca.cronofy.com`, `api-de.cronofy.com` gives `app-de.cronofy.com`, `api-sg.cronofy.com` gives `app-sg.cronofy.com`, `api-uk.cronofy.com` gives `app-uk.cronofy.com`, `api.cronofy.com` gives `app.cronofy.com`.

Before consenting, the person reads: “Connects calendars through the Cronofy data centre the app uses: its six data centres operate as entirely separate instances, and no personally identifiable information flows between them. The app reads the events of every connected calendar, creates events and changes the events it created; whatever the app asks, Cronofy asks the calendar provider for full access to the calendar account.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/cronofy`.
- Scopes asked: `read_events`, `create_event`.
- Refresh: a grant with a refresh token is refreshed at `https://{apiHost}/oauth/token`.
- Revoke: RFC 7009 at `https://{apiHost}/oauth/token/revoke`, sending the refresh token, else the access token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.calendars.list(…)`

`GET /v1/calendars` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendars/list-calendars/>)

Returns an object with `calendars` (a list, each an object with `calendar_id` (a string), `calendar_name?` (a string), `profile_id?` (a string), `profile_name?` (a string), `provider_name?` (a string), `calendar_readonly?` (a boolean), `calendar_deleted?` (a boolean), `calendar_primary?` (a boolean)).

### `api.events.list(…)`

`GET /v1/events` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendar-events/read-events/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `tzid` | query | a string | yes | An IANA time zone, such as Europe/Paris. |
| `from` | query | a string | no | The first day, within the last 42 days (the default). |
| `to` | query | a string | no | The day after the last, at most 201 days ahead (the default). |
| `calendar_ids[]` | query | a string | no | One calendar; all of them when left out. |
| `include_managed` | query | a boolean | no | Also the events the app manages (left out by default). |
| `only_managed` | query | a boolean | no | Only the events the app manages. |
| `last_modified` | query | a string | no | Only events changed in the calendar since this time. |
| `include_deleted` | query | a boolean | no |  |

Yields each record: an object with `event_uid` (a string), `calendar_id?` (a string), `summary?` (a string), `start?` (a string), `end?` (a string), `status?` (a string), `event_id?` (a string), `updated?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.events.create(…)`

`POST /v1/calendars/{calendar_id}/events` · [docs](<https://docs.cronofy.com/api-reference/calendar-control/calendar-events/upsert-event/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `calendar_id` | path | a string | yes | A calendar that is not read-only or deleted. |
| `event_id` | body | a string | yes | The app's own id for the event. |
| `summary` | body | a string | yes | Up to 1024 characters. |
| `start` | body | a string | yes | A time in UTC, or a date for an all-day event. |
| `end` | body | a string | yes | Exclusive: a time when start is a time, a date when it is a date. |
| `tzid` | body | a string | yes | The event's IANA time zone. |
| `description` | body | a string | no | Plain text, up to 4096 characters; left out, kept on an update. |
| `location` | body | an object with `description` (a string) | no |  |
| `transparency` | body | a string, one of `opaque`, `transparent` | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `cronofy-hmac-sha256` header, any of its `,`-separated pieces.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/cronofy`.
