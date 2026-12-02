# Cafe24

Generated from [`src/catalogue/cafe24.ts`](../../src/catalogue/cafe24.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://apidocs.cafe24.com/en/docs/guide/oauth2-authentication>
- Id: `cafe24`, imported from `0-integrations/catalogue/cafe24`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{mallId}.cafe24api.com/api/v2/admin`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.cafe24` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{mallId}.cafe24api.com/api/v2/oauth/authorize`; the code is exchanged at `https://{mallId}.cafe24api.com/api/v2/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `mallId` | Mall ID | the person |  |  | Your Cafe24 shopping mall ID: yourmall for yourmall.cafe24api.com. |

Before consenting, the person reads: “Cafe24 reviews an app before more than five malls can install it. The grant reads the mall's store settings, its products, its orders, and its customers' personal information: names, emails, phones, addresses, birthdays, refund bank accounts and more.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/cafe24`.
- Scopes asked: `mall.read_store`, `mall.read_product`, `mall.read_order`, `mall.read_privacy`.
- Refresh: a grant with a refresh token is refreshed at `https://{mallId}.cafe24api.com/api/v2/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://{mallId}.cafe24api.com/api/v2/oauth/revoke`, with the access token; `{clientId}` is the app's OAuth client id.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 100. |

Yields each record: an object with `product_no` (an integer), `product_code?` (a string), `product_name?` (a string), `display?` (a string), `selling?` (a string), `created_date?` (a string), `updated_date?` (a string).

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

`GET /products/{product_no}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-products-by-product-no>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `product_no` | path | an integer | yes |  |

Returns an object with `product` (an object with `product_no` (an integer), `product_code?` (a string), `product_name?` (a string), `display?` (a string), `selling?` (a string), `created_date?` (a string), `updated_date?` (a string)).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 1,000. |

Yields each record: an object with `order_id` (a string), `currency?` (a string), `order_date?` (a string), `payment_date?` (a string), `paid?` (a string), `canceled?` (a string), `member_id?` (a string).

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{order_id}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-orders-by-order-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_id` | path | a string | yes |  |

Returns an object with `order` (an object with `order_id` (a string), `currency?` (a string), `order_date?` (a string), `payment_date?` (a string), `paid?` (a string), `canceled?` (a string), `member_id?` (a string)).

### `api.customers.list(…)`

`GET /customersprivacy` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-customersprivacy>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page holds, at most 1,000. |

Yields each record: an object with `member_id` (a string), `name?` (a string), `email?` (a string), `cellphone?` (a string), `phone?` (a string), `address1?` (a string), `zipcode?` (a string), `created_date?` (a string).

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customersprivacy/{member_id}` · [docs](<https://apidocs.cafe24.com/en/docs/admin/get-customersprivacy-by-member-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | a string | yes |  |

Returns an object with `customersprivacy` (an object with `member_id` (a string), `name?` (a string), `email?` (a string), `cellphone?` (a string), `phone?` (a string), `address1?` (a string), `zipcode?` (a string), `created_date?` (a string)).
