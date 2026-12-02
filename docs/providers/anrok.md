# Anrok

Generated from [`src/catalogue/anrok.ts`](../../src/catalogue/anrok.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://apidocs.anrok.com/>
- Id: `anrok`, imported from `0-integrations/catalogue/anrok`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.anrok.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API key from your seller account's API keys page in Anrok ({sellerId}/{apiKeyId}/secret.{secret}). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`POST /v1/seller/customers/list` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 25 by default, 100 at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `emailAddress?` (a string).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`POST /v1/seller/customers/id:{customerId}/get` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersGet>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `emailAddress?` (a string).

### `api.customers.create(…)`

`POST /v1/seller/customers/create` · [docs](<https://apidocs.anrok.com/#tag/Customers/operation/customersCreate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `name` | body | a string | yes |  |
| `emailAddress` | body | a string | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.transactions.list(…)`

`POST /v1/seller/transactions/list` · [docs](<https://apidocs.anrok.com/#tag/Transactions/operation/transactionsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body, first page only | any JSON value | no | { type: "lastModifiedAfter", value: \<an ISO 8601 date-time in UTC, YYYY-MM-DDTHH:mm:ss.dddZ\> } or { type: "filingInfo", value: { filingAssociationStatus: "associated", jurisId, jurisFilingId } }. |
| `limit` | body | an integer | no | 10 by default, 20 at most. |

Yields each record: an object with `id` (a string), `type?` (a string), `anrokCreatedTime?` (a string), `anrokModifiedTime?` (a string), `sourceBillingSystem?` (any JSON value), `body?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

`POST /v1/seller/transactions/id:{transactionId}/get` · [docs](<https://apidocs.anrok.com/#tag/Transactions/operation/transactionsGet>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transactionId` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `anrokCreatedTime?` (a string), `anrokModifiedTime?` (a string), `sourceBillingSystem?` (any JSON value), `body?` (any JSON value).

### `api.products.list(…)`

`POST /v1/seller/products/list` · [docs](<https://apidocs.anrok.com/#tag/Products/operation/productsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no |  |
| `includeDefaultProducts` | body | a boolean | no | Also the default products of your integrations. |

Yields each record: an object with `name` (a string), `externalId?` (a string), `productType?` (a string), `description?` (a string), `taxCategoryId?` (an object with `type?` (a string), `id?` (a string)), `taxCategoryName?` (a string), `createdTime?` (a string).

Paged (`cursor`), read with `for await`.

### `api.productTaxCategories.list(…)`

`POST /v1/seller/productTaxCategories/list` · [docs](<https://apidocs.anrok.com/#tag/Products/operation/productTaxCategoriesList>)

Returns an object with `productTaxCategories` (a list, each an object with `id` (an object with `type` (a string), `id` (a string)), `name` (a string)).
