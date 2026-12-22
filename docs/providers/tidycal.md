# TidyCal

Generated from [`src/catalogue/tidycal.ts`](../../src/catalogue/tidycal.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://tidycal.com/developer/docs>
- Import: `import { tidycal } from '0-integrations/catalogue/tidycal'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://tidycal.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own TidyCal account (Integrations, Advanced, Manage API keys, Personal tokens): an integration that other people sign in to needs its own OAuth 2.0 client. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.bookingTypes.list(…)`

`GET /booking-types` · [docs](<https://tidycal.com/developer/docs#tag/Booking-Types/operation/list-booking-types>)

Yields `{ id: integer; title?: string; url_slug?: string; duration_minutes?: integer; url?: string; disabled_at?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.bookings.list(…)`

`GET /bookings` · [docs](<https://tidycal.com/developer/docs#tag/Bookings/operation/list-bookings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `starts_at` | query | `string` | no | Bookings starting from this ISO 8601 time. |
| `ends_at` | query | `string` | no | Bookings ending before this ISO 8601 time. |
| `cancelled` | query | `boolean` | no | Only cancelled bookings. |

Yields `{ id: integer; booking_type_id?: integer; starts_at?: string; ends_at?: string; cancelled_at?: string; timezone?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.bookings.get(…)`

`GET /bookings/{booking}` · [docs](<https://tidycal.com/developer/docs#tag/Bookings/operation/get-booking>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `booking` | path | `integer` | yes |

Returns `{ id: integer; booking_type_id?: integer; starts_at?: string; ends_at?: string; cancelled_at?: string; timezone?: string; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.bookings.create(…)`

`POST /booking-types/{bookingType}/bookings` · [docs](<https://tidycal.com/developer/docs#tag/Booking-Types/operation/create-booking>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bookingType` | path | `integer` | yes |  |
| `name` | body | `string` | yes |  |
| `email` | body | `string` | yes |  |
| `timezone` | body | `string` | yes |  |
| `starts_at` | body | `string` | no | In UTC, for one booking. |
| `bookings` | body | `{ starts_at: string }[]` | no | The sessions of a package booking. |
| `booking_questions` | body | `unknown[]` | no |  |
| `coupon_code` | body | `string` | no |  |

Require at least one set: `starts_at`; or `bookings`.

Returns `{ data: unknown }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `tidycal-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/tidycal`.
