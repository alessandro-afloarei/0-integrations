# Lightspeed Retail (X-Series)

Generated from [`src/catalogue/lightspeedx.ts`](../../src/catalogue/lightspeedx.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://x-series-api.lightspeedhq.com/docs/authorization>
- Id: `lightspeedx`, imported from `0-integrations/catalogue/lightspeedx`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domainPrefix}.retail.lightspeed.app/api/2026-10`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.lightspeedx` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://secure.retail.lightspeed.app/connect`; the code is exchanged at `https://{domainPrefix}.retail.lightspeed.app/api/1.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domainPrefix` | Store domain prefix | the person |  |  | The domain prefix of your store: mystore in mystore.retail.lightspeed.app. |

Before consenting, the person reads: “Sign in to the store whose domain prefix you typed, as a user with the admin role. The grant only reads: products (with their types, images, brands and tags, not their costs), every sale and payment, customers and customer groups (each customer's name, email, phones, addresses, date of birth, gender, tax ID and notes), outlets, the store's whole account configuration and its payment types (not the internal ones).”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/lightspeedx`.
- Scopes asked: `products:read`, `sales:read`, `customers:read`, `outlets:read`, `retailer:read`, `payment_types:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{domainPrefix}.retail.lightspeed.app/api/1.0/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://x-series-api.lightspeedhq.com/reference/listproducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | The maximum number of items to be returned in the response. |

Yields each record: an object with `id` (a string), `variant_name` (a string), `sku` (a string), `family_id` (a string), `prices` (an object with `price_excluding_tax` (a string), `price_including_tax?` (a string)), `created_at` (a string), `updated_at` (a string), `deleted_at?` (a string).

Paged (`last`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getproductbyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `variant_name` (a string), `sku` (a string), `family_id` (a string), `prices` (an object with `price_excluding_tax` (a string), `price_including_tax?` (a string)), `created_at` (a string), `updated_at` (a string), `deleted_at?` (a string)).

### `api.sales.list(…)`

`GET /sales` · [docs](<https://x-series-api.lightspeedhq.com/reference/listsales>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | The maximum number of items to be returned in the response. |

Yields each record: an object with `id` (a string), `receipt_number?` (a string), `state?` (a string), `customer_id?` (a string), `date?` (a string), `totals?` (an object with `price?` (a number), `price_incl_tax?` (a number), `tax?` (a number)), `line_items?` (a list, each an object with `id?` (a string), `product?` (an object with `id?` (a string), `name?` (a string), `sku?` (a string)), `quantity?` (a number)), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.sales.get(…)`

`GET /sales/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getsalebyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `receipt_number?` (a string), `state?` (a string), `customer_id?` (a string), `date?` (a string), `totals?` (an object with `price?` (a number), `price_incl_tax?` (a number), `tax?` (a number)), `line_items?` (a list, each an object with `id?` (a string), `product?` (an object with `id?` (a string), `name?` (a string), `sku?` (a string)), `quantity?` (a number)), `updated_at?` (a string)).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://x-series-api.lightspeedhq.com/reference/listcustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | The maximum number of items to be returned in the response. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `mobile?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://x-series-api.lightspeedhq.com/reference/getcustomerbyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `mobile?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.outlets.list(…)`

`GET /outlets` · [docs](<https://x-series-api.lightspeedhq.com/reference/listoutlets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | The maximum number of items to be returned in the response. |

Yields each record: an object with `id` (a string), `name` (a string), `currency` (a string), `display_prices` (a string), `time_zone?` (a string), `deleted_at?` (a string).

Paged (`cursor`), read with `for await`.
