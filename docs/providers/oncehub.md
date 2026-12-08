# OnceHub

Generated from [`src/catalogue/oncehub.ts`](../../src/catalogue/oncehub.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://help.oncehub.com/developers/overview/authentication/>
- Id: `oncehub`, imported from `0-integrations/catalogue/oncehub`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.oncehub.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own OnceHub account: OnceHub's API terms bar sharing the key, so no app for other accounts connects this way. The API needs the Enterprise plan or a trial account. Make a key under the gear icon, Account Integrations, then APIs \& Webhooks (shown once). The key reaches the whole account: besides what this connection reads and books, it can cancel, reassign and mark bookings as no-shows, ask guests to reschedule, make one-time booking links, add, change and delete users and contacts, change users' availability, read SMS notifications and manage webhooks. A booking emails the guest. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.bookingCalendars.list(…)`

`GET /booking-calendars` · [docs](<https://help.oncehub.com/developers/api/#tag/booking-calendars/GET/booking-calendars>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `host` | query | a string | no | A user or team id. |
| `limit` | query | an integer | no | 10 by default, 1 to 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `subject?` (a string), `host?` (a string), `published?` (a boolean), `duration_minutes?` (a number), `url?` (a string).

Paged (`last`), read with `for await`.

### `api.bookings.list(…)`

`GET /bookings` · [docs](<https://help.oncehub.com/developers/api/#tag/bookings/GET/bookings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | requested, scheduled, rescheduled, completed, canceled or no\_show. |
| `booking_calendar` | query | a string | no |  |
| `starting_time.gt` | query | a string | no |  |
| `starting_time.lt` | query | a string | no |  |
| `last_updated_time.gt` | query | a string | no |  |
| `limit` | query | an integer | no | 10 by default, 1 to 100. |

Yields each record: an object with `id` (a string), `subject?` (a string), `status?` (a string), `starting_time?` (a string), `duration_minutes?` (an integer), `booking_calendar?` (a string), `creation_time?` (a string), `last_updated_time?` (a string).

Paged (`last`), read with `for await`.

### `api.bookings.get(…)`

`GET /bookings/{id}` · [docs](<https://help.oncehub.com/developers/api/#tag/bookings/GET/bookings/{id}>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `subject?` (a string), `status?` (a string), `starting_time?` (a string), `duration_minutes?` (an integer), `booking_calendar?` (a string), `creation_time?` (a string), `last_updated_time?` (a string), or `null` when it is not found.

### `api.bookings.create(…)`

`POST /booking-calendars/{id}/schedule` · [docs](<https://help.oncehub.com/developers/api/#tag/booking-calendars/POST/booking-calendars/{id}/schedule>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The booking calendar. |
| `start_time` | body | a string | yes | An available time slot, in full ISO 8601. |
| `guest_time_zone` | body | a string | yes | The guest's IANA time zone. |
| `booking_form` | body | an object with `name` (a string), `email` (a string) | yes | The guest's name and email. |

Returns an object with `id` (a string).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `oncehub-signature` header, any of its `s` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/oncehub`.
