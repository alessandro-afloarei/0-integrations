# AfterShip

Generated from [`src/catalogue/aftership.ts`](../../src/catalogue/aftership.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `aftership`, imported from `0-integrations/catalogue/aftership`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.aftership.com/docs/tracking/quickstart/authentication
- Base URL: `https://api.aftership.com/tracking/2026-07`

## Sign-in

### OAuth 2

The person consents at `https://apps.aftership.com/oauth/authorize`; the code is exchanged at `https://apps.aftership.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own AfterShip account: AfterShip's API agreement says a key is not shared with a third party, so an app for other accounts connects with OAuth 2. Make it under API keys in AfterShip; the plain key is enough (no AES or RSA signing). No AfterShip page says a key can be narrowed: expect it to reach the whole Tracking API, so it can also create, change, retrack, complete and delete trackings (a new tracking can email and text its buyer), detect couriers, predict delivery dates, and add, change and delete carrier connections. AfterShip's pricing lists the API from its Premium plan up ("Full analytics, API and webhooks"), not in Essentials. |

Before consenting, the person reads: “AfterShip gives OAuth access to apps in its Partner Program, which merchants install from its App Store. Approving lets the app read your trackings, with each shipment's customer names, emails and phone numbers, and AfterShip's list of couriers.”

- Scopes asked: `aftership:tracking:read`, `aftership:courier:read`.
- Refresh: a grant with a refresh token is refreshed at `https://apps.aftership.com/oauth/token`.
- Revoke: none declared.

```ts
import { aftership } from '0-integrations/catalogue/aftership';

// In integrations({ ... }):
entries: [aftership],
oauth: { aftership: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/aftership; the person starts with a form posted to https://app.example.com/api/integrations/connect/aftership.
const api = await app.open(aftership, connectionId, owner);
const answer = await api?.trackings.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own AfterShip account: AfterShip's API agreement says a key is not shared with a third party, so an app for other accounts connects with OAuth 2. Make it under API keys in AfterShip; the plain key is enough (no AES or RSA signing). No AfterShip page says a key can be narrowed: expect it to reach the whole Tracking API, so it can also create, change, retrack, complete and delete trackings (a new tracking can email and text its buyer), detect couriers, predict delivery dates, and add, change and delete carrier connections. AfterShip's pricing lists the API from its Premium plan up ("Full analytics, API and webhooks"), not in Essentials. |

```ts
import { aftership } from '0-integrations/catalogue/aftership';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(aftership, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/aftership.
const api = await app.open(aftership, connectionId, owner);
const answer = await api?.trackings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `trackings.list`

`GET /trackings` · [docs](https://www.aftership.com/docs/tracking/jh865r66gc6hi-get-trackings)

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

Returns an object with `data` (an object with `trackings` (a list, each an object with `id` (a string), `tracking_number?` (a string), `slug?` (a string), `tag?` (a string), `subtag?` (a string), `order_id?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`cursor`): a walk reads the records at `data.trackings`.

### `trackings.get`

`GET /trackings/{id}` · [docs](https://www.aftership.com/docs/tracking/bcb1azgtk9n6r-get-a-tracking-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `tracking_number?` (a string), `slug?` (a string), `tag?` (a string), `subtag?` (a string), `order_id?` (a string), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `couriers.list`

`GET /couriers` · [docs](https://www.aftership.com/docs/tracking/ukw8ouy82dp1k-get-couriers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `active` | query | a boolean | no | Only the couriers the account has activated. |
| `slug` | query | a string | no | Courier codes, comma-separated. |

Returns an object with `data` (an object with `couriers` (a list, each an object with `slug` (a string), `name?` (a string), `other_name?` (a string), `default_language?` (a string), `required_fields?` (a list, each a string))).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `aftership-hmac-sha256` header.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/aftership` once `webhooks: { secrets: { aftership: secret } }` holds the secret.
