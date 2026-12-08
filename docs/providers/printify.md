# Printify

Generated from [`src/catalogue/printify.ts`](../../src/catalogue/printify.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.printify.com/>
- Id: `printify`, imported from `0-integrations/catalogue/printify`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.printify.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | Your own, or one a Printify merchant gives you: Printify's API terms let a merchant share it. Generate it under My Profile \> Connections with only the scopes shops.read, products.read and orders.read (it then reads the account's shops, products and orders, with each order's recipient name, email, phone and address). A token lasts a year. Not for a Printful Enterprise account: this connects to Printify. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.shops.list(…)`

`GET /shops.json` · [docs](<https://developers.printify.com/>)

Returns a list, each an object with `id` (an integer), `title?` (a string), `sales_channel?` (a string).

### `api.products.list(…)`

`GET /shops/{shop_id}/products.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `limit` | query | an integer | no | Results a page, at most 50. |

Yields each record: an object with `id` (a string), `title?` (a string), `visible?` (a boolean), `is_locked?` (a boolean), `blueprint_id?` (an integer), `print_provider_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /shops/{shop_id}/products/{product_id}.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `product_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `visible?` (a boolean), `is_locked?` (a boolean), `blueprint_id?` (an integer), `print_provider_id?` (an integer), `created_at?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.orders.list(…)`

`GET /shops/{shop_id}/orders.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `limit` | query | an integer | no | Results a page, at most 50. |
| `status` | query | a string | no | An order status (pending, on-hold, in-production, fulfilled, canceled…). |
| `sku` | query | a string | no | Orders holding a product of this SKU. |

Yields each record: an object with `id` (a string), `app_order_id?` (a string), `status?` (a string), `total_price?` (an integer), `total_shipping?` (an integer), `total_tax?` (an integer), `created_at?` (a string), `line_items?` (a list, each an object with `product_id?` (a string), `variant_id?` (an integer), `quantity?` (an integer)).

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /shops/{shop_id}/orders/{order_id}.json` · [docs](<https://developers.printify.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `order_id` | path | a string | yes |  |

Returns an object with `id` (a string), `app_order_id?` (a string), `status?` (a string), `total_price?` (an integer), `total_shipping?` (an integer), `total_tax?` (an integer), `created_at?` (a string), `line_items?` (a list, each an object with `product_id?` (a string), `variant_id?` (an integer), `quantity?` (an integer)), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-pfy-signature` header after `sha256=`.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/printify`.
