# TaxJar

Generated from [`src/catalogue/taxjar.ts`](../../src/catalogue/taxjar.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.taxjar.com/integrations/authentication/>
- Import: `import { taxjar } from '0-integrations/catalogue/taxjar'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api.taxjar.com` | `api.taxjar.com`, `api.sandbox.taxjar.com` | Live, or the sandbox for testing with a sandbox API token. |
| `apiToken` | API token | the user, secret |  |  | From TaxJar under Account, API Access; the API needs a TaxJar account with a paid subscription. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developers.taxjar.com/api/reference/#get-list-customers>)

Returns `{ customers: string[] }`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-a-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ customer: { customer_id: string; exemption_type?: string; name?: string; country?: string; state?: string; zip?: string; city?: string; street?: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developers.taxjar.com/api/reference/#post-create-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | body | `string` | yes |  |
| `exemption_type` | body | `string` (`wholesale`, `government`, `other`, `non_exempt`) | yes |  |
| `name` | body | `string` | yes |  |
| `exempt_regions` | body | `{ country: string; state: string }[]` | no | Where the customer is exempt: two-letter ISO country and state codes. |
| `country` | body | `string` | no |  |
| `state` | body | `string` | no |  |
| `zip` | body | `string` | no |  |
| `city` | body | `string` | no |  |
| `street` | body | `string` | no |  |

Returns `{ customer: { customer_id: string; exemption_type?: string; name?: string; country?: string; state?: string; zip?: string; city?: string; street?: string } }`.

### `api.orders.list(…)`

`GET /transactions/orders` · [docs](<https://developers.taxjar.com/api/reference/#get-list-order-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_date` | query | `string` | no | Only those recorded on this date (or use the range). |
| `from_transaction_date` | query | `string` | no |  |
| `to_transaction_date` | query | `string` | no |  |
| `provider` | query | `string` | no | Where they were recorded; api by default. |

Returns `{ orders: string[] }`.

### `api.orders.get(…)`

`GET /transactions/orders/{transaction_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-an-order-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | `string` | yes |  |
| `provider` | query | `string` | no | Where it was recorded; api by default. |

Returns `{ order: { transaction_id: string; transaction_date?: string; provider?: string; exemption_type?: string; to_country?: string; to_state?: string; amount?: unknown; sales_tax?: unknown } }` (or `null` on 404).

### `api.refunds.list(…)`

`GET /transactions/refunds` · [docs](<https://developers.taxjar.com/api/reference/#get-list-refund-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_date` | query | `string` | no | Only those recorded on this date (or use the range). |
| `from_transaction_date` | query | `string` | no |  |
| `to_transaction_date` | query | `string` | no |  |
| `provider` | query | `string` | no | Where they were recorded; api by default. |

Returns `{ refunds: string[] }`.

### `api.refunds.get(…)`

`GET /transactions/refunds/{transaction_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-a-refund-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | `string` | yes |  |
| `provider` | query | `string` | no | Where it was recorded; api by default. |

Returns `{ refund: { transaction_id: string; transaction_date?: string; provider?: string; exemption_type?: string; to_country?: string; to_state?: string; amount?: unknown; sales_tax?: unknown } }` (or `null` on 404).

### `api.taxCategories.list(…)`

`GET /categories` · [docs](<https://developers.taxjar.com/api/reference/#get-list-tax-categories>)

Returns `{ categories: { product_tax_code: string; name?: string; description?: string }[] }`.
