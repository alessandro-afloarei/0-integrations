# commercetools

Generated from [`src/catalogue/commercetools.ts`](../../src/catalogue/commercetools.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.commercetools.com/api/authorization>
- Id: `commercetools`, imported from `0-integrations/catalogue/commercetools`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/{projectKey}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://{authHost}/oauth/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.us-central1.gcp.commercetools.com` | `api.us-central1.gcp.commercetools.com`, `api.us-east-2.aws.commercetools.com`, `api.europe-west1.gcp.commercetools.com`, `api.eu-central-1.aws.commercetools.com`, `api.australia-southeast1.gcp.commercetools.com` | Your Project's Region, by the API URL shown when its API Client was made: North America (Google Cloud, Iowa) api.us-central1.gcp.commercetools.com, North America (AWS, Ohio) api.us-east-2.aws.commercetools.com, Europe (Google Cloud, Belgium) api.europe-west1.gcp.commercetools.com, Europe (AWS, Frankfurt) api.eu-central-1.aws.commercetools.com or Australia (Google Cloud, Sydney) api.australia-southeast1.gcp.commercetools.com. |
| `projectKey` | Project key | the person |  |  | The key of your commercetools Project. |
| `clientId` | Client ID | the person |  |  | For your own commercetools Project: an API Client made in the Merchant Center (Settings \> Developer settings) with the View scopes for Products, Orders, Customers and Project settings, and no Manage scope. The client then reads all products, product types, channels, inventory, reviews, product discounts, categories and tax categories; all carts and orders, associate carts and orders, zones, cart discounts, discount codes, states and shipping methods; all customers with their emails, names and addresses, and customer groups; all custom objects; and the Project's settings. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

- `{authHost}`: the host the `apiHost` choice gives: `api.us-central1.gcp.commercetools.com` gives `auth.us-central1.gcp.commercetools.com`, `api.us-east-2.aws.commercetools.com` gives `auth.us-east-2.aws.commercetools.com`, `api.europe-west1.gcp.commercetools.com` gives `auth.europe-west1.gcp.commercetools.com`, `api.eu-central-1.aws.commercetools.com` gives `auth.eu-central-1.aws.commercetools.com`, `api.australia-southeast1.gcp.commercetools.com` gives `auth.australia-southeast1.gcp.commercetools.com`.

- Scopes asked: `view_products:{projectKey}`, `view_orders:{projectKey}`, `view_customers:{projectKey}`, `view_project_settings:{projectKey}`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.commercetools.com/api/projects/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 0 to 500 (20 by default). |

Yields each record: an object with `id` (a string), `key?` (a string), `productType` (an object with `id` (a string)), `masterData` (an object with `published` (a boolean), `hasStagedChanges` (a boolean)), `createdAt` (a string), `lastModifiedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://docs.commercetools.com/api/projects/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `key?` (a string), `productType` (an object with `id` (a string)), `masterData` (an object with `published` (a boolean), `hasStagedChanges` (a boolean)), `createdAt` (a string), `lastModifiedAt` (a string), or `null` when it is not found.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.commercetools.com/api/projects/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 0 to 500 (20 by default). |

Yields each record: an object with `id` (a string), `orderNumber?` (a string), `customerId?` (a string), `orderState` (a string), `paymentState?` (a string), `totalPrice` (an object with `centAmount` (an integer), `currencyCode` (a string)), `createdAt` (a string), `lastModifiedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://docs.commercetools.com/api/projects/orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `orderNumber?` (a string), `customerId?` (a string), `orderState` (a string), `paymentState?` (a string), `totalPrice` (an object with `centAmount` (an integer), `currencyCode` (a string)), `createdAt` (a string), `lastModifiedAt` (a string), or `null` when it is not found.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.commercetools.com/api/projects/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 0 to 500 (20 by default). |

Yields each record: an object with `id` (a string), `email` (a string), `firstName?` (a string), `lastName?` (a string), `customerNumber?` (a string), `isEmailVerified` (a boolean), `createdAt` (a string), `lastModifiedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://docs.commercetools.com/api/projects/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email` (a string), `firstName?` (a string), `lastName?` (a string), `customerNumber?` (a string), `isEmailVerified` (a boolean), `createdAt` (a string), `lastModifiedAt` (a string), or `null` when it is not found.

### `api.inventory.list(…)`

`GET /inventory` · [docs](<https://docs.commercetools.com/api/projects/inventory>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 0 to 500 (20 by default). |

Yields each record: an object with `id` (a string), `key?` (a string), `sku` (a string), `supplyChannel?` (an object with `id` (a string)), `quantityOnStock` (an integer), `availableQuantity` (an integer), `createdAt` (a string), `lastModifiedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.reviews.list(…)`

`GET /reviews` · [docs](<https://docs.commercetools.com/api/projects/reviews>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, 0 to 500 (20 by default). |

Yields each record: an object with `id` (a string), `rating?` (an integer), `target?` (an object with `typeId` (a string), `id` (a string)), `includedInStatistics` (a boolean), `state?` (an object with `id` (a string)), `customer?` (an object with `id` (a string)), `createdAt` (a string), `lastModifiedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.reviews.get(…)`

`GET /reviews/{id}` · [docs](<https://docs.commercetools.com/api/projects/reviews>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `rating?` (an integer), `target?` (an object with `typeId` (a string), `id` (a string)), `includedInStatistics` (a boolean), `state?` (an object with `id` (a string)), `customer?` (an object with `id` (a string)), `createdAt` (a string), `lastModifiedAt` (a string), or `null` when it is not found.
