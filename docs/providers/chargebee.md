# Chargebee

Generated from [`src/catalogue/chargebee.ts`](../../src/catalogue/chargebee.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.chargebee.com/docs/api/auth>
- Import: `import { chargebee } from '0-integrations/catalogue/chargebee'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{site}.chargebee.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `site` | Site name | the user | Your Chargebee site name, the part before .chargebee.com (such as acme-test). A test site and a live site are two sites, each with its own keys. |
| `apiKey` | API key | the user, secret | From Settings, Configure Chargebee, API Keys and Webhooks. A Read-only: All key reads everything here; a Read-only: Restricted key reads invoices and transactions only with read-only access to transactional data, and items with read-only access to the Product Catalog. Creating a customer needs a full-access key, which reaches every resource, payments included. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://apidocs.chargebee.com/docs/api/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `updated_at[after]` | query | `integer` | no | A UTC time in seconds: only what was updated after it. |
| `email[is]` | query | `string` | no | Only the customers with this email. |

Yields `{ customer: { id: string; first_name?: string; last_name?: string; email?: string; company?: string; phone?: string; created_at: integer; updated_at?: integer } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[after]`, sent as Unix seconds.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://apidocs.chargebee.com/docs/api/customers/retrieve-a-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ customer: { id: string; first_name?: string; last_name?: string; email?: string; company?: string; phone?: string; created_at: integer; updated_at?: integer } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://apidocs.chargebee.com/docs/api/customers/create-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | form | `string` | no | Chargebee makes one when left out. |
| `first_name` | form | `string` | no |  |
| `last_name` | form | `string` | no |  |
| `email` | form | `string` | no | Configured email notifications are sent to this email address: a site that has switched on its "Customer created" welcome email (Welcome email for customer creation) emails it when this call creates the customer. |
| `phone` | form | `string` | no |  |
| `company` | form | `string` | no |  |

Returns `{ customer: { id: string; first_name?: string; last_name?: string; email?: string; company?: string; phone?: string; created_at: integer; updated_at?: integer } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 100 characters, sent as `chargebee-idempotency-key`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://apidocs.chargebee.com/docs/api/invoices/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `updated_at[after]` | query | `integer` | no | A UTC time in seconds: only what was updated after it. |

Yields `{ invoice: { id: string; customer_id: string; subscription_id?: string; status: string; date?: integer; total?: integer; amount_due?: integer; currency_code: string } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[after]`, sent as Unix seconds.

### `api.invoices.get(…)`

`GET /invoices/{invoice_id}` · [docs](<https://apidocs.chargebee.com/docs/api/invoices/retrieve-an-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_id` | path | `string` | yes |

Returns `{ invoice: { id: string; customer_id: string; subscription_id?: string; status: string; date?: integer; total?: integer; amount_due?: integer; currency_code: string } }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://apidocs.chargebee.com/docs/api/transactions/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `updated_at[after]` | query | `integer` | no | A UTC time in seconds: only what was updated after it. |

Yields `{ transaction: { id: string; customer_id?: string; subscription_id?: string; type: string; date?: integer; amount?: integer; currency_code: string; status?: string } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[after]`, sent as Unix seconds.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://apidocs.chargebee.com/docs/api/transactions/retrieve-a-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `string` | yes |

Returns `{ transaction: { id: string; customer_id?: string; subscription_id?: string; type: string; date?: integer; amount?: integer; currency_code: string; status?: string } }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://apidocs.chargebee.com/docs/api/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `updated_at[after]` | query | `integer` | no | A UTC time in seconds: only what was updated after it. |

Yields `{ subscription: { id: string; customer_id: string; status: string; currency_code: string; current_term_end?: integer; created_at?: integer; updated_at?: integer } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[after]`, sent as Unix seconds.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://apidocs.chargebee.com/docs/api/subscriptions/retrieve-a-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ subscription: { id: string; customer_id: string; status: string; currency_code: string; current_term_end?: integer; created_at?: integer; updated_at?: integer } }` (or `null` on 404).

### `api.items.list(…)`

`GET /items` · [docs](<https://apidocs.chargebee.com/docs/api/items/list-items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `updated_at[after]` | query | `integer` | no | A UTC time in seconds: only what was updated after it. |

Yields `{ item: { id: string; name: string; description?: string; status?: string; type: string; item_family_id?: string; updated_at?: integer } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at[after]`, sent as Unix seconds.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/chargebee`.
