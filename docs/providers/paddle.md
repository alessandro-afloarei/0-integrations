# Paddle

Generated from [`src/catalogue/paddle.ts`](../../src/catalogue/paddle.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `paddle`, imported from `0-integrations/catalogue/paddle`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.paddle.com/api-reference/about/authentication
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.paddle.com` | `api.paddle.com`, `sandbox-api.paddle.com` | Live, or the sandbox, a separate account with its own keys. |
| `apiKey` | API key | the person, secret |  |  | An API key from Paddle > My account > Settings > Authentication (pdl_live_… or pdl_sdbx_…), with customer.read, which sign-in reads, and what your calls need: customer.write, transaction.read, subscription.read, product.read. A key expires on the date set when it is made: 90 days later by default, at most a year. |

```ts
import { paddle } from '0-integrations/catalogue/paddle';

// In integrations({ ... }):
entries: [paddle],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/paddle.
const api = await app.open(paddle, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://developer.paddle.com/api-reference/customers/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Exact email addresses, comma-separated. |
| `search` | query | a string | no | Searches id, name and email. |
| `status` | query | a string | no | active (the default) or archived, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://developer.paddle.com/api-reference/customers/get-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://developer.paddle.com/api-reference/customers/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `name` | body | a string, or null | no |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)).

### `customers.update`

`PATCH /customers/{customer_id}` · [docs](https://developer.paddle.com/api-reference/customers/update-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |
| `name` | body | a string, or null | no | null clears it. |
| `email` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)).

### `transactions.list`

`GET /transactions` · [docs](https://developer.paddle.com/api-reference/transactions/list-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no | Customer ids, comma-separated. |
| `subscription_id` | query | a string | no | Subscription ids, comma-separated. |
| `status` | query | a string | no | Statuses, comma-separated. |
| `per_page` | query | an integer | no | 30, the default and the maximum. |

Returns an object with `data` (a list, each an object with `id` (a string), `status` (a string), `customer_id?` (a string), `subscription_id?` (a string), `currency_code` (a string), `invoice_number?` (a string), `created_at` (a string), `billed_at?` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `transactions.get`

`GET /transactions/{transaction_id}` · [docs](https://developer.paddle.com/api-reference/transactions/get-transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status` (a string), `customer_id?` (a string), `subscription_id?` (a string), `currency_code` (a string), `invoice_number?` (a string), `created_at` (a string), `billed_at?` (a string)), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://developer.paddle.com/api-reference/subscriptions/list-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no | Customer ids, comma-separated. |
| `status` | query | a string | no | Statuses, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `status` (a string), `customer_id` (a string), `currency_code` (a string), `started_at?` (a string), `next_billed_at?` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://developer.paddle.com/api-reference/subscriptions/get-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status` (a string), `customer_id` (a string), `currency_code` (a string), `started_at?` (a string), `next_billed_at?` (a string), `created_at` (a string), `updated_at` (a string)), or null when it is not found.

### `products.list`

`GET /products` · [docs](https://developer.paddle.com/api-reference/products/list-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | active (the default) or archived, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `description?` (a string), `type` (a string), `status` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`last`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{timestamp}:{body}`, hex, in the `paddle-signature` header, any of its `h1` pieces.
The timestamp, in the `ts` piece, is checked for age.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/paddle` once `webhooks: { secrets: { paddle: secret } }` holds the secret.
