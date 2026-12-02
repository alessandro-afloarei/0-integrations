# Razorpay

Generated from [`src/catalogue/razorpay.ts`](../../src/catalogue/razorpay.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `razorpay`, imported from `0-integrations/catalogue/razorpay`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://razorpay.com/docs/api/authentication
- Base URL: `https://api.razorpay.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://auth.razorpay.com/authorize`; the code is exchanged at `https://auth.razorpay.com/token`.

- Scopes asked: `read_only`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.razorpay.com/token`.
- Revoke: none declared.

```ts
import { razorpay } from '0-integrations/catalogue/razorpay';

// In integrations({ ... }):
entries: [razorpay],
oauth: { razorpay: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/razorpay; the person starts with a form posted to https://app.example.com/api/integrations/connect/razorpay.
const api = await app.open(razorpay, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `keyId` | Key ID | the person |  |  |  |
| `keySecret` | Key secret | the person, secret |  |  | For your own Razorpay account: the key id and secret from API Keys in the Dashboard (live or test mode). A Technology Partner's app for other businesses connects with OAuth 2, as Razorpay requires. |

```ts
import { razorpay } from '0-integrations/catalogue/razorpay';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(razorpay, 'key')],

// The person's form posts { secret: { keySecret }, values: { keyId } } to https://app.example.com/api/integrations/connect/razorpay.
const api = await app.open(razorpay, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://razorpay.com/docs/api/customers/fetch-all)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `email?` (a string), `contact?` (a string), `gstin?` (a string), `created_at?` (an integer)).

Paged (`offset`): a walk reads the records at `items`.

### `customers.get`

`GET /customers/{id}` · [docs](https://razorpay.com/docs/api/customers/fetch-with-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `contact?` (a string), `gstin?` (a string), `created_at?` (an integer), or null when it is not found.

### `invoices.list`

`GET /invoices` · [docs](https://razorpay.com/docs/api/payments/invoices/fetch-all)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |
| `customer_id` | query | a string | no | Only the invoices of this customer. |

Returns an object with `items` (a list, each an object with `id` (a string), `invoice_number?` (a string), `customer_id?` (a string), `status?` (a string), `amount?` (an integer), `currency?` (a string), `short_url?` (a string), `issued_at?` (an integer)).

Paged (`offset`): a walk reads the records at `items`.

### `invoices.get`

`GET /invoices/{id}` · [docs](https://razorpay.com/docs/api/payments/invoices/fetch-with-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `invoice_number?` (a string), `customer_id?` (a string), `status?` (a string), `amount?` (an integer), `currency?` (a string), `short_url?` (a string), `issued_at?` (an integer), or null when it is not found.

### `payments.list`

`GET /payments` · [docs](https://razorpay.com/docs/api/payments/fetch-all-payments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `method?` (a string), `order_id?` (a string), `captured?` (a boolean), `created_at?` (an integer)).

Paged (`offset`): a walk reads the records at `items`.

### `payments.get`

`GET /payments/{id}` · [docs](https://razorpay.com/docs/api/payments/fetch-with-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `method?` (a string), `order_id?` (a string), `captured?` (a boolean), `created_at?` (an integer), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://razorpay.com/docs/api/payments/subscriptions/fetch-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |
| `plan_id` | query | a string | no |  |

Returns an object with `items` (a list, each an object with `id` (a string), `plan_id?` (a string), `customer_id?` (a string), `status?` (a string), `current_start?` (an integer), `current_end?` (an integer), `total_count?` (an integer), `paid_count?` (an integer)).

Paged (`offset`): a walk reads the records at `items`.

### `subscriptions.get`

`GET /subscriptions/{id}` · [docs](https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `plan_id?` (a string), `customer_id?` (a string), `status?` (a string), `current_start?` (an integer), `current_end?` (an integer), `total_count?` (an integer), `paid_count?` (an integer), or null when it is not found.

### `plans.list`

`GET /plans` · [docs](https://razorpay.com/docs/api/payments/subscriptions/fetch-all-plans)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `period?` (a string), `interval?` (an integer), `item?` (any JSON value), `created_at?` (an integer)).

Paged (`offset`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-razorpay-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/razorpay` once `webhooks: { secrets: { razorpay: secret } }` holds the secret.
