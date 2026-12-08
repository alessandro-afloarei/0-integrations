# Paddle

Generated from [`src/catalogue/paddle.ts`](../../src/catalogue/paddle.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.paddle.com/api-reference/about/authentication>
- Id: `paddle`, imported from `0-integrations/catalogue/paddle`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.paddle.com` | `api.paddle.com`, `sandbox-api.paddle.com` | Live, or the sandbox, a separate account with its own keys. |
| `apiKey` | API key | the person, secret |  |  | An API key from Paddle \> My account \> Settings \> Authentication (pdl\_live\_… or pdl\_sdbx\_…), with customer.read, which sign-in reads, and what your calls need: customer.write, transaction.read, subscription.read, product.read. A key expires on the date set when it is made: 90 days later by default, at most a year. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.paddle.com/api-reference/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Exact email addresses, comma-separated. |
| `search` | query | a string | no | Searches id, name and email. |
| `status` | query | a string | no | active (the default) or archived, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Yields each record: an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string).

Paged (`last`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developer.paddle.com/api-reference/customers/get-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)), or `null` when it is not found.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developer.paddle.com/api-reference/customers/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `name` | body | a string, or null | no |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)).

### `api.customers.update(…)`

`PATCH /customers/{customer_id}` · [docs](<https://developer.paddle.com/api-reference/customers/update-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |
| `name` | body | a string, or null | no | null clears it. |
| `email` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `email` (a string), `status` (a string), `locale?` (a string), `created_at` (a string), `updated_at` (a string)).

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://developer.paddle.com/api-reference/transactions/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no | Customer ids, comma-separated. |
| `subscription_id` | query | a string | no | Subscription ids, comma-separated. |
| `status` | query | a string | no | Statuses, comma-separated. |
| `per_page` | query | an integer | no | 30, the default and the maximum. |

Yields each record: an object with `id` (a string), `status` (a string), `customer_id?` (a string), `subscription_id?` (a string), `currency_code` (a string), `invoice_number?` (a string), `created_at` (a string), `billed_at?` (a string).

Paged (`last`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://developer.paddle.com/api-reference/transactions/get-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status` (a string), `customer_id?` (a string), `subscription_id?` (a string), `currency_code` (a string), `invoice_number?` (a string), `created_at` (a string), `billed_at?` (a string)), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.paddle.com/api-reference/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no | Customer ids, comma-separated. |
| `status` | query | a string | no | Statuses, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Yields each record: an object with `id` (a string), `status` (a string), `customer_id` (a string), `currency_code` (a string), `started_at?` (a string), `next_billed_at?` (a string), `created_at` (a string), `updated_at` (a string).

Paged (`last`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://developer.paddle.com/api-reference/subscriptions/get-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status` (a string), `customer_id` (a string), `currency_code` (a string), `started_at?` (a string), `next_billed_at?` (a string), `created_at` (a string), `updated_at` (a string)), or `null` when it is not found.

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.paddle.com/api-reference/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | active (the default) or archived, comma-separated. |
| `per_page` | query | an integer | no | 50 by default, at most 200. |

Yields each record: an object with `id` (a string), `name` (a string), `description?` (a string), `type` (a string), `status` (a string), `created_at` (a string), `updated_at` (a string).

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}:{body}`, hex, in the `paddle-signature` header, any of its `h1` pieces.
The timestamp, in the `ts` piece, is checked for age.
Each delivery is deduped on the body's `event_id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/paddle`.
