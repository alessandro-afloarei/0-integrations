# AfterShip

Generated from [`src/catalogue/aftership.ts`](../../src/catalogue/aftership.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.aftership.com/docs/tracking/quickstart/authentication>
- Id: `aftership`, imported from `0-integrations/catalogue/aftership`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.aftership.com/tracking/2026-07`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.aftership` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://apps.aftership.com/oauth/authorize`; the code is exchanged at `https://apps.aftership.com/oauth/token`; the access token is sent on every call in the `as-access-token` header.

Before consenting, the person reads: “AfterShip gives OAuth access to apps in its Partner Program, which merchants install from its App Store. Approving lets the app read your trackings, with each shipment's customer names, emails and phone numbers, and AfterShip's list of couriers.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/aftership`.
- Scopes asked: `aftership:tracking:read`, `aftership:courier:read`.
- Refresh: a grant with a refresh token is refreshed at `https://apps.aftership.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(aftership, 'key')` in `entries`.

The person enters a key, sent on every call in the `as-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own AfterShip account: AfterShip's API agreement says a key is not shared with a third party, so an app for other accounts connects with OAuth 2. Make it under API keys in AfterShip; the plain key is enough (no AES or RSA signing). No AfterShip page says a key can be narrowed: expect it to reach the whole Tracking API, so it can also create, change, retrack, complete and delete trackings (a new tracking can email and text its buyer), detect couriers, predict delivery dates, and add, change and delete carrier connections. AfterShip's pricing lists the API from its Premium plan up ("Full analytics, API and webhooks"), not in Essentials. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.trackings.list(…)`

`GET /trackings` · [docs](<https://www.aftership.com/docs/tracking/jh865r66gc6hi-get-trackings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Trackings a page: 100 by default, at most 200. |
| `tag` | query | a string, one of `Pending`, `InfoReceived`, `InTransit`, `OutForDelivery`, `AttemptFail`, `Delivered`, `AvailableForPickup`, `Exception`, `Expired` | no |  |
| `slug` | query | a string | no | Courier codes, comma-separated (dhl,ups,usps). |
| `tracking_numbers` | query | a string | no | Up to 50 tracking numbers, comma-separated. |
| `order_id` | query | a string | no | Order ids, comma-separated. |
| `created_at_min` | query | a string | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `created_at_max` | query | a string | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `updated_at_min` | query | a string | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `updated_at_max` | query | a string | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |

Yields each record: an object with `id` (a string), `tracking_number?` (a string), `slug?` (a string), `tag?` (a string), `subtag?` (a string), `order_id?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.trackings.get(…)`

`GET /trackings/{id}` · [docs](<https://www.aftership.com/docs/tracking/bcb1azgtk9n6r-get-a-tracking-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `tracking_number?` (a string), `slug?` (a string), `tag?` (a string), `subtag?` (a string), `order_id?` (a string), `created_at?` (a string), `updated_at?` (a string)), or `null` when it is not found.

### `api.couriers.list(…)`

`GET /couriers` · [docs](<https://www.aftership.com/docs/tracking/ukw8ouy82dp1k-get-couriers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | a boolean | no | Only the couriers the account has activated. |
| `slug` | query | a string | no | Courier codes, comma-separated. |

Returns an object with `data` (an object with `couriers` (a list, each an object with `slug` (a string), `name?` (a string), `other_name?` (a string), `default_language?` (a string), `required_fields?` (a list, each a string))).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `aftership-hmac-sha256` header.
Each delivery is deduped on the body's `event_id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/aftership`.
