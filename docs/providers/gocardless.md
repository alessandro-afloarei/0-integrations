# GoCardless

Generated from [`src/catalogue/gocardless.ts`](../../src/catalogue/gocardless.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `gocardless`, imported from `0-integrations/catalogue/gocardless`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.gocardless.com/docs/api-reference/oauth-reference
- Base URL: `https://api.gocardless.com`

## Sign-in

### OAuth 2

The person consents at `https://connect.gocardless.com/oauth/authorize`; the code is exchanged at `https://connect.gocardless.com/oauth/access_token`.

- Scopes asked: `read_only`.
- Refresh: a grant with a refresh token is refreshed at `https://connect.gocardless.com/oauth/access_token`.
- Revoke: RFC 7009 at `https://connect.gocardless.com/oauth/revoke`, the access token.

```ts
import { gocardless } from '0-integrations/catalogue/gocardless';

// In integrations({ ... }):
entries: [gocardless],
oauth: { gocardless: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/gocardless; the person starts with a form posted to https://app.example.com/api/integrations/connect/gocardless.
const api = await app.open(gocardless, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own GoCardless account: a live access token from Developers, then Create access token, in your dashboard. An app for other GoCardless accounts connects with OAuth 2, as GoCardless requires. |

```ts
import { gocardless } from '0-integrations/catalogue/gocardless';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(gocardless, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/gocardless.
const api = await app.open(gocardless, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://docs.gocardless.com/docs/api-reference/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page: 50 by default, at most 500. |

Returns an object with `customers` (a list, each an object with `id` (a string), `created_at?` (a string), `email?` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `country_code?` (a string)).

Paged (`cursor`): a walk reads the records at `customers`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://docs.gocardless.com/docs/api-reference/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `customers` (an object with `id` (a string), `created_at?` (a string), `email?` (a string), `given_name?` (a string), `family_name?` (a string), `company_name?` (a string), `country_code?` (a string)), or null when it is not found.

### `payments.list`

`GET /payments` · [docs](https://docs.gocardless.com/docs/api-reference/payment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page: 50 by default, at most 500. |
| `customer` | query | a string | no | Only the payments of this customer (its CU id). |

Returns an object with `payments` (a list, each an object with `id` (a string), `created_at` (a string), `amount` (an integer), `currency` (a string), `status` (a string), `charge_date?` (a string), `description?` (a string), `links?` (an object with `mandate?` (a string), `subscription?` (a string))).

Paged (`cursor`): a walk reads the records at `payments`.

### `payments.get`

`GET /payments/{payment_id}` · [docs](https://docs.gocardless.com/docs/api-reference/payment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payment_id` | path | a string | yes |  |

Returns an object with `payments` (an object with `id` (a string), `created_at` (a string), `amount` (an integer), `currency` (a string), `status` (a string), `charge_date?` (a string), `description?` (a string), `links?` (an object with `mandate?` (a string), `subscription?` (a string))), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://docs.gocardless.com/docs/api-reference/subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page: 50 by default, at most 500. |
| `customer` | query | a string | no | Only the subscriptions of this customer (its CU id). |

Returns an object with `subscriptions` (a list, each an object with `id` (a string), `created_at?` (a string), `name?` (a string), `amount?` (an integer), `currency?` (a string), `interval_unit?` (a string), `status?` (a string), `links?` (an object with `mandate?` (a string))).

Paged (`cursor`): a walk reads the records at `subscriptions`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://docs.gocardless.com/docs/api-reference/subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `subscriptions` (an object with `id` (a string), `created_at?` (a string), `name?` (a string), `amount?` (an integer), `currency?` (a string), `interval_unit?` (a string), `status?` (a string), `links?` (an object with `mandate?` (a string))), or null when it is not found.

### `refunds.list`

`GET /refunds` · [docs](https://docs.gocardless.com/docs/api-reference/refund)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page: 50 by default, at most 500. |
| `payment` | query | a string | no | Only the refunds of this payment (its PM id). |

Returns an object with `refunds` (a list, each an object with `id` (a string), `created_at` (a string), `amount` (an integer), `currency` (a string), `status` (a string), `reference?` (a string), `links?` (an object with `payment?` (a string), `mandate?` (a string))).

Paged (`cursor`): a walk reads the records at `refunds`.

### `refunds.get`

`GET /refunds/{refund_id}` · [docs](https://docs.gocardless.com/docs/api-reference/refund)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `refund_id` | path | a string | yes |  |

Returns an object with `refunds` (an object with `id` (a string), `created_at` (a string), `amount` (an integer), `currency` (a string), `status` (a string), `reference?` (a string), `links?` (an object with `payment?` (a string), `mandate?` (a string))), or null when it is not found.

### `payouts.list`

`GET /payouts` · [docs](https://docs.gocardless.com/docs/api-reference/payout)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page: 50 by default, at most 500. |

Returns an object with `payouts` (a list, each an object with `id` (a string), `created_at` (a string), `amount` (an integer), `deducted_fees` (an integer), `currency` (a string), `reference` (a string), `status` (a string), `arrival_date?` (a string)).

Paged (`cursor`): a walk reads the records at `payouts`.

### `payouts.get`

`GET /payouts/{payout_id}` · [docs](https://docs.gocardless.com/docs/api-reference/payout)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payout_id` | path | a string | yes |  |

Returns an object with `payouts` (an object with `id` (a string), `created_at` (a string), `amount` (an integer), `deducted_fees` (an integer), `currency` (a string), `reference` (a string), `status` (a string), `arrival_date?` (a string)), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `webhook-signature` header.
Each delivery is deduped on `id`, each event of `events` on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/gocardless` once `webhooks: { secrets: { gocardless: secret } }` holds the secret.
