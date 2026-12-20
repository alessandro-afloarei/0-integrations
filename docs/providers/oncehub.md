# OnceHub

Generated from [`src/catalogue/oncehub.ts`](../../src/catalogue/oncehub.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.oncehub.com/developers/overview/authentication/>
- Import: `import { oncehub } from '0-integrations/catalogue/oncehub'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.oncehub.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own OnceHub account: OnceHub's API terms bar sharing the key, so no app for other accounts connects this way. The API needs the Enterprise plan or a trial account. Make a key under the gear icon, Account Integrations, then APIs \& Webhooks (shown once). The key reaches the whole account: besides what this connection reads and books, it can cancel, reassign and mark bookings as no-shows, ask guests to reschedule, make one-time booking links, add, change and delete users and contacts, change users' availability, read SMS notifications and manage webhooks. A booking emails the guest. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.bookingCalendars.list(…)`

`GET /booking-calendars` · [docs](<https://help.oncehub.com/developers/api/#tag/booking-calendars/GET/booking-calendars>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `host` | query | `string` | no | A user or team id. |
| `limit` | query | `integer` | no | 10 by default, 1 to 100. |

Yields `{ id: string; name?: string; subject?: string; host?: string; published?: boolean; duration_minutes?: number; url?: string }`.

Paged (`last`), read with `for await`.

### `api.bookings.list(…)`

`GET /bookings` · [docs](<https://help.oncehub.com/developers/api/#tag/bookings/GET/bookings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | requested, scheduled, rescheduled, completed, canceled or no\_show. |
| `booking_calendar` | query | `string` | no |  |
| `starting_time.gt` | query | `string` | no |  |
| `starting_time.lt` | query | `string` | no |  |
| `last_updated_time.gt` | query | `string` | no |  |
| `limit` | query | `integer` | no | 10 by default, 1 to 100. |

Yields `{ id: string; subject?: string; status?: string; starting_time?: string; duration_minutes?: integer; booking_calendar?: string; creation_time?: string; last_updated_time?: string }`.

Paged (`last`), read with `for await`.

### `api.bookings.get(…)`

`GET /bookings/{id}` · [docs](<https://help.oncehub.com/developers/api/#tag/bookings/GET/bookings/{id}>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; subject?: string; status?: string; starting_time?: string; duration_minutes?: integer; booking_calendar?: string; creation_time?: string; last_updated_time?: string }` (or `null` on 404).

### `api.bookings.create(…)`

`POST /booking-calendars/{id}/schedule` · [docs](<https://help.oncehub.com/developers/api/#tag/booking-calendars/POST/booking-calendars/{id}/schedule>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The booking calendar. |
| `start_time` | body | `string` | yes | An available time slot, in full ISO 8601. |
| `guest_time_zone` | body | `string` | yes | The guest's IANA time zone. |
| `booking_form` | body | `{ name: string; email: string }` | yes | The guest's name and email. |

Returns `{ id: string }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `oncehub-signature`, any `s` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/oncehub`.
