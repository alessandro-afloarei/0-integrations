# AfterShip

Generated from [`src/catalogue/aftership.ts`](../../src/catalogue/aftership.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.aftership.com/docs/tracking/quickstart/authentication>
- Import: `import { aftership } from '0-integrations/catalogue/aftership'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.aftership.com/tracking/2026-07`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.aftership` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://apps.aftership.com/oauth/authorize`; the code is exchanged at `https://apps.aftership.com/oauth/token`; the access token is sent in the `as-access-token` header.

Before consenting, the user reads: “AfterShip gives OAuth access to apps in its Partner Program, which merchants install from its App Store. Approving lets the app read your trackings, with each shipment's customer names, emails and phone numbers, and AfterShip's list of couriers.”

- Redirect URI: `<baseUrl>/callback/aftership`.
- Scopes: `aftership:tracking:read`, `aftership:courier:read`.
- Refresh: `https://apps.aftership.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(aftership, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `as-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own AfterShip account: AfterShip's API agreement says a key is not shared with a third party, so an app for other accounts connects with OAuth 2. Make it under API keys in AfterShip; the plain key is enough (no AES or RSA signing). No AfterShip page says a key can be narrowed: expect it to reach the whole Tracking API, so it can also create, change, retrack, complete and delete trackings (a new tracking can email and text its buyer), detect couriers, predict delivery dates, and add, change and delete carrier connections. AfterShip's pricing lists the API from its Premium plan up ("Full analytics, API and webhooks"), not in Essentials. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.trackings.list(…)`

`GET /trackings` · [docs](<https://www.aftership.com/docs/tracking/jh865r66gc6hi-get-trackings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Trackings a page: 100 by default, at most 200. |
| `tag` | query | `string` (`Pending`, `InfoReceived`, `InTransit`, `OutForDelivery`, `AttemptFail`, `Delivered`, `AvailableForPickup`, `Exception`, `Expired`) | no |  |
| `slug` | query | `string` | no | Courier codes, comma-separated (dhl,ups,usps). |
| `tracking_numbers` | query | `string` | no | Up to 50 tracking numbers, comma-separated. |
| `order_id` | query | `string` | no | Order ids, comma-separated. |
| `created_at_min` | query | `string` | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `created_at_max` | query | `string` | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `updated_at_min` | query | `string` | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |
| `updated_at_max` | query | `string` | no | A time with its offset, as 2013-03-15T16:41:56+08:00. |

Yields `{ id: string; tracking_number?: string; slug?: string; tag?: string; subtag?: string; order_id?: string; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.trackings.get(…)`

`GET /trackings/{id}` · [docs](<https://www.aftership.com/docs/tracking/bcb1azgtk9n6r-get-a-tracking-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; tracking_number?: string; slug?: string; tag?: string; subtag?: string; order_id?: string; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.couriers.list(…)`

`GET /couriers` · [docs](<https://www.aftership.com/docs/tracking/ukw8ouy82dp1k-get-couriers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | `boolean` | no | Only the couriers the account has activated. |
| `slug` | query | `string` | no | Courier codes, comma-separated. |

Returns `{ data: { couriers: { slug: string; name?: string; other_name?: string; default_language?: string; required_fields?: string[] }[] } }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `aftership-hmac-sha256`.
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/aftership`.
