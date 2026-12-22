# commercetools

Generated from [`src/catalogue/commercetools.ts`](../../src/catalogue/commercetools.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.commercetools.com/api/authorization>
- Import: `import { commercetools } from '0-integrations/catalogue/commercetools'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/{projectKey}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{authHost}/oauth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.us-central1.gcp.commercetools.com` | `api.us-central1.gcp.commercetools.com`, `api.us-east-2.aws.commercetools.com`, `api.europe-west1.gcp.commercetools.com`, `api.eu-central-1.aws.commercetools.com`, `api.australia-southeast1.gcp.commercetools.com` | Your Project's Region, by the API URL shown when its API Client was made: North America (Google Cloud, Iowa) api.us-central1.gcp.commercetools.com, North America (AWS, Ohio) api.us-east-2.aws.commercetools.com, Europe (Google Cloud, Belgium) api.europe-west1.gcp.commercetools.com, Europe (AWS, Frankfurt) api.eu-central-1.aws.commercetools.com or Australia (Google Cloud, Sydney) api.australia-southeast1.gcp.commercetools.com. |
| `projectKey` | Project key | the user |  |  | The key of your commercetools Project. |
| `clientId` | Client ID | the user |  |  | For your own commercetools Project: an API Client made in the Merchant Center (Settings \> Developer settings) with the View scopes for Products, Orders, Customers and Project settings, and no Manage scope. The client then reads all products, product types, channels, inventory, reviews, product discounts, categories and tax categories; all carts and orders, associate carts and orders, zones, cart discounts, discount codes, states and shipping methods; all customers with their emails, names and addresses, and customer groups; all custom objects; and the Project's settings. |
| `clientSecret` | Client secret | the user, secret |  |  |  |

- `{authHost}`: host from `apiHost` (`api.us-central1.gcp.commercetools.com` → `auth.us-central1.gcp.commercetools.com`, `api.us-east-2.aws.commercetools.com` → `auth.us-east-2.aws.commercetools.com`, `api.europe-west1.gcp.commercetools.com` → `auth.europe-west1.gcp.commercetools.com`, `api.eu-central-1.aws.commercetools.com` → `auth.eu-central-1.aws.commercetools.com`, `api.australia-southeast1.gcp.commercetools.com` → `auth.australia-southeast1.gcp.commercetools.com`).

- Scopes: `view_products:{projectKey}`, `view_orders:{projectKey}`, `view_customers:{projectKey}`, `view_project_settings:{projectKey}`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.commercetools.com/api/projects/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 0 to 500 (20 by default). |

Yields `{ id: string; key?: string; productType: { id: string }; masterData: { published: boolean; hasStagedChanges: boolean }; createdAt: string; lastModifiedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://docs.commercetools.com/api/projects/products>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; key?: string; productType: { id: string }; masterData: { published: boolean; hasStagedChanges: boolean }; createdAt: string; lastModifiedAt: string }` (or `null` on 404).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.commercetools.com/api/projects/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 0 to 500 (20 by default). |

Yields `{ id: string; orderNumber?: string; customerId?: string; orderState: string; paymentState?: string; totalPrice: { centAmount: integer; currencyCode: string }; createdAt: string; lastModifiedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://docs.commercetools.com/api/projects/orders>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; orderNumber?: string; customerId?: string; orderState: string; paymentState?: string; totalPrice: { centAmount: integer; currencyCode: string }; createdAt: string; lastModifiedAt: string }` (or `null` on 404).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.commercetools.com/api/projects/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 0 to 500 (20 by default). |

Yields `{ id: string; email: string; firstName?: string; lastName?: string; customerNumber?: string; isEmailVerified: boolean; createdAt: string; lastModifiedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://docs.commercetools.com/api/projects/customers>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email: string; firstName?: string; lastName?: string; customerNumber?: string; isEmailVerified: boolean; createdAt: string; lastModifiedAt: string }` (or `null` on 404).

### `api.inventory.list(…)`

`GET /inventory` · [docs](<https://docs.commercetools.com/api/projects/inventory>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 0 to 500 (20 by default). |

Yields `{ id: string; key?: string; sku: string; supplyChannel?: { id: string }; quantityOnStock: integer; availableQuantity: integer; createdAt: string; lastModifiedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.reviews.list(…)`

`GET /reviews` · [docs](<https://docs.commercetools.com/api/projects/reviews>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page holds, 0 to 500 (20 by default). |

Yields `{ id: string; rating?: integer; target?: { typeId: string; id: string }; includedInStatistics: boolean; state?: { id: string }; customer?: { id: string }; createdAt: string; lastModifiedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.reviews.get(…)`

`GET /reviews/{id}` · [docs](<https://docs.commercetools.com/api/projects/reviews>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; rating?: integer; target?: { typeId: string; id: string }; includedInStatistics: boolean; state?: { id: string }; customer?: { id: string }; createdAt: string; lastModifiedAt: string }` (or `null` on 404).
