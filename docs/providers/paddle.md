# Paddle

Generated from [`src/catalogue/paddle.ts`](../../src/catalogue/paddle.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.paddle.com/api-reference/about/authentication>
- Import: `import { paddle } from '0-integrations/catalogue/paddle'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api.paddle.com` | `api.paddle.com`, `sandbox-api.paddle.com` | Live, or the sandbox, a separate account with its own keys. |
| `apiKey` | API key | the user, secret |  |  | An API key from Paddle \> My account \> Settings \> Authentication (pdl\_live\_… or pdl\_sdbx\_…), with customer.read, which sign-in reads, and what your calls need: customer.write, transaction.read, subscription.read, product.read. A key expires on the date set when it is made: 90 days later by default, at most a year. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.paddle.com/api-reference/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Exact email addresses, comma-separated. |
| `search` | query | `string` | no | Searches id, name and email. |
| `status` | query | `string` | no | active (the default) or archived, comma-separated. |
| `per_page` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name?: string; email: string; status: string; locale?: string; created_at: string; updated_at: string }`.

Paged (`last`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developer.paddle.com/api-reference/customers/get-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ data: { id: string; name?: string; email: string; status: string; locale?: string; created_at: string; updated_at: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developer.paddle.com/api-reference/customers/create-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `email` | body | `string` | yes |
| `name` | body | `string` or `null` | no |

Returns `{ data: { id: string; name?: string; email: string; status: string; locale?: string; created_at: string; updated_at: string } }`.

### `api.customers.update(…)`

`PATCH /customers/{customer_id}` · [docs](<https://developer.paddle.com/api-reference/customers/update-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | `string` | yes |  |
| `name` | body | `string` or `null` | no | null clears it. |
| `email` | body | `string` | no |  |

Returns `{ data: { id: string; name?: string; email: string; status: string; locale?: string; created_at: string; updated_at: string } }`.

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://developer.paddle.com/api-reference/transactions/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no | Customer ids, comma-separated. |
| `subscription_id` | query | `string` | no | Subscription ids, comma-separated. |
| `status` | query | `string` | no | Statuses, comma-separated. |
| `updated_at[GTE]` | query | `string` | no | RFC 3339, as 2023-04-18T17:03:26Z: updated at or after it. |
| `per_page` | query | `integer` | no | 30, the default and the maximum. |

Yields `{ id: string; status: string; customer_id?: string; subscription_id?: string; currency_code: string; invoice_number?: string; created_at: string; billed_at?: string }`.

Paged (`last`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[GTE]`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://developer.paddle.com/api-reference/transactions/get-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `string` | yes |

Returns `{ data: { id: string; status: string; customer_id?: string; subscription_id?: string; currency_code: string; invoice_number?: string; created_at: string; billed_at?: string } }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.paddle.com/api-reference/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no | Customer ids, comma-separated. |
| `status` | query | `string` | no | Statuses, comma-separated. |
| `per_page` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; status: string; customer_id: string; currency_code: string; started_at?: string; next_billed_at?: string; created_at: string; updated_at: string }`.

Paged (`last`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://developer.paddle.com/api-reference/subscriptions/get-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ data: { id: string; status: string; customer_id: string; currency_code: string; started_at?: string; next_billed_at?: string; created_at: string; updated_at: string } }` (or `null` on 404).

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.paddle.com/api-reference/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | active (the default) or archived, comma-separated. |
| `per_page` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name: string; description?: string; type: string; status: string; created_at: string; updated_at: string }`.

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}:{body}` (hex) in `paddle-signature`, any `h1` piece.
Timestamp in `ts` piece (checked for age).
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/paddle`.
