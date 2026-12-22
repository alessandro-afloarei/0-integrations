# Anrok

Generated from [`src/catalogue/anrok.ts`](../../src/catalogue/anrok.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.anrok.com/>
- Import: `import { anrok } from '0-integrations/catalogue/anrok'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.anrok.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An API key from your seller account's API keys page in Anrok ({sellerId}/{apiKeyId}/secret.{secret}). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`POST /v1/seller/customers/list` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no | 25 by default, 100 at most. |

Yields `{ id: string; name?: string; emailAddress?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`POST /v1/seller/customers/id:{customerId}/get` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersGet>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customerId` | path | `string` | yes |

Returns `{ id: string; name?: string; emailAddress?: string }`.

### `api.customers.create(…)`

`POST /v1/seller/customers/create` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersCreate>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |
| `name` | body | `string` | yes |
| `emailAddress` | body | `string` | no |

Returns provider response as-is (or `null` when empty).

### `api.transactions.list(…)`

`POST /v1/seller/transactions/list` · [docs](<https://apidocs.anrok.com/#tag/Transactions/operation/transactionsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body, first page only | `unknown` | no | { type: "lastModifiedAfter", value: \<an ISO 8601 date-time in UTC, YYYY-MM-DDTHH:mm:ss.dddZ\> } or { type: "filingInfo", value: { filingAssociationStatus: "associated", jurisId, jurisFilingId } }. |
| `limit` | body | `integer` | no | 10 by default, 20 at most. |

Yields `{ id: string; type?: string; anrokCreatedTime?: string; anrokModifiedTime?: string; sourceBillingSystem?: unknown; body?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

`POST /v1/seller/transactions/id:{transactionId}/get` · [docs](<https://apidocs.anrok.com/#tag/Transactions/operation/transactionsGet>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transactionId` | path | `string` | yes |

Returns `{ id: string; type?: string; anrokCreatedTime?: string; anrokModifiedTime?: string; sourceBillingSystem?: unknown; body?: unknown }`.

### `api.products.list(…)`

`POST /v1/seller/products/list` · [docs](<https://apidocs.anrok.com/#tag/Products/operation/productsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no |  |
| `includeDefaultProducts` | body | `boolean` | no | Also the default products of your integrations. |

Yields `{ name: string; externalId?: string; productType?: string; description?: string; taxCategoryId?: { type?: string; id?: string }; taxCategoryName?: string; createdTime?: string }`.

Paged (`cursor`), read with `for await`.

### `api.productTaxCategories.list(…)`

`POST /v1/seller/productTaxCategories/list` · [docs](<https://apidocs.anrok.com/#tag/Products/operation/productTaxCategoriesList>)

Returns `{ productTaxCategories: { id: { type: string; id: string }; name: string }[] }`.
