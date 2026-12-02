# Anrok

Generated from [`src/catalogue/anrok.ts`](../../src/catalogue/anrok.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `anrok`, imported from `0-integrations/catalogue/anrok`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://apidocs.anrok.com/
- Base URL: `https://api.anrok.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API key from your seller account's API keys page in Anrok ({sellerId}/{apiKeyId}/secret.{secret}). |

```ts
import { anrok } from '0-integrations/catalogue/anrok';

// In integrations({ ... }):
entries: [anrok],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/anrok.
const api = await app.open(anrok, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`POST /v1/seller/customers/list` · [docs](https://apidocs.anrok.com/#tag/Customers/operation/customersList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 25 by default, 100 at most. |

Returns an object with `customers` (a list, each an object with `id` (a string), `name?` (a string), `emailAddress?` (a string)).

Paged (`cursor`): a walk reads the records at `customers`.

### `customers.get`

`POST /v1/seller/customers/id:{customerId}/get` · [docs](https://apidocs.anrok.com/#tag/Customers/operation/customersGet)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `emailAddress?` (a string).

### `customers.create`

`POST /v1/seller/customers/create` · [docs](https://apidocs.anrok.com/#tag/Customers/operation/customersCreate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `name` | body | a string | yes |  |
| `emailAddress` | body | a string | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `transactions.list`

`POST /v1/seller/transactions/list` · [docs](https://apidocs.anrok.com/#tag/Transactions/operation/transactionsList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | any JSON value | no | { type: "lastModifiedAfter", value: <an ISO 8601 date-time in UTC, YYYY-MM-DDTHH:mm:ss.dddZ> } or { type: "filingInfo", value: { filingAssociationStatus: "associated", jurisId, jurisFilingId } }. |
| `limit` | body | an integer | no | 10 by default, 20 at most. |

Returns an object with `transactions` (a list, each an object with `id` (a string), `type?` (a string), `anrokCreatedTime?` (a string), `anrokModifiedTime?` (a string), `sourceBillingSystem?` (any JSON value), `body?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `transactions`.

### `transactions.get`

`POST /v1/seller/transactions/id:{transactionId}/get` · [docs](https://apidocs.anrok.com/#tag/Transactions/operation/transactionsGet)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transactionId` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `anrokCreatedTime?` (a string), `anrokModifiedTime?` (a string), `sourceBillingSystem?` (any JSON value), `body?` (any JSON value).

### `products.list`

`POST /v1/seller/products/list` · [docs](https://apidocs.anrok.com/#tag/Products/operation/productsList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no |  |
| `includeDefaultProducts` | body | a boolean | no | Also the default products of your integrations. |

Returns an object with `products` (a list, each an object with `name` (a string), `externalId?` (a string), `productType?` (a string), `description?` (a string), `taxCategoryId?` (an object with `type?` (a string), `id?` (a string)), `taxCategoryName?` (a string), `createdTime?` (a string)).

Paged (`cursor`): a walk reads the records at `products`.

### `productTaxCategories.list`

`POST /v1/seller/productTaxCategories/list` · [docs](https://apidocs.anrok.com/#tag/Products/operation/productTaxCategoriesList)

Returns an object with `productTaxCategories` (a list, each an object with `id` (an object with `type` (a string), `id` (a string)), `name` (a string)).
