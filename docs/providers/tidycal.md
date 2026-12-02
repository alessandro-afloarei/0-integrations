# TidyCal

Generated from [`src/catalogue/tidycal.ts`](../../src/catalogue/tidycal.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `tidycal`, imported from `0-integrations/catalogue/tidycal`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://tidycal.com/developer/docs
- Base URL: `https://tidycal.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own TidyCal account (Integrations, Advanced, Manage API keys, Personal tokens): an integration that other people sign in to needs its own OAuth 2.0 client. |

```ts
import { tidycal } from '0-integrations/catalogue/tidycal';

// In integrations({ ... }):
entries: [tidycal],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/tidycal.
const api = await app.open(tidycal, connectionId, owner);
const answer = await api?.bookingTypes.list();
```

## Operations

A key ending in `?` may be missing or null.

### `bookingTypes.list`

`GET /booking-types` · [docs](https://tidycal.com/developer/docs#tag/Booking-Types/operation/list-booking-types)

Returns an object with `data` (a list, each an object with `id` (an integer), `title?` (a string), `url_slug?` (a string), `duration_minutes?` (an integer), `url?` (a string), `disabled_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `bookings.list`

`GET /bookings` · [docs](https://tidycal.com/developer/docs#tag/Bookings/operation/list-bookings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `starts_at` | query | a string | no | Bookings starting from this ISO 8601 time. |
| `ends_at` | query | a string | no | Bookings ending before this ISO 8601 time. |
| `cancelled` | query | a boolean | no | Only cancelled bookings. |

Returns an object with `data` (a list, each an object with `id` (an integer), `booking_type_id?` (an integer), `starts_at?` (a string), `ends_at?` (a string), `cancelled_at?` (a string), `timezone?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `bookings.get`

`GET /bookings/{booking}` · [docs](https://tidycal.com/developer/docs#tag/Bookings/operation/get-booking)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `booking` | path | an integer | yes |  |

Returns an object with `id` (an integer), `booking_type_id?` (an integer), `starts_at?` (a string), `ends_at?` (a string), `cancelled_at?` (a string), `timezone?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `bookings.create`

`POST /booking-types/{bookingType}/bookings` · [docs](https://tidycal.com/developer/docs#tag/Booking-Types/operation/create-booking)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bookingType` | path | an integer | yes |  |
| `name` | body | a string | yes |  |
| `email` | body | a string | yes |  |
| `timezone` | body | a string | yes |  |
| `starts_at` | body | a string | no | In UTC, for one booking. |
| `bookings` | body | a list, each an object with `starts_at` (a string) | no | The sessions of a package booking. |
| `booking_questions` | body | a list, each any JSON value | no |  |
| `coupon_code` | body | a string | no |  |

Give every argument of at least one set: `starts_at`; or `bookings`.

Returns an object with `data` (any JSON value).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `tidycal-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/tidycal` once `webhooks: { secrets: { tidycal: secret } }` holds the secret.
