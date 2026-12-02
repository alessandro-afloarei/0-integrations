# Printify

Generated from [`src/catalogue/printify.ts`](../../src/catalogue/printify.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `printify`, imported from `0-integrations/catalogue/printify`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.printify.com/
- Base URL: `https://api.printify.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | Your own, or one a Printify merchant gives you: Printify's API terms let a merchant share it. Generate it under My Profile > Connections with only the scopes shops.read, products.read and orders.read (it then reads the account's shops, products and orders, with each order's recipient name, email, phone and address). A token lasts a year. Not for a Printful Enterprise account: this connects to Printify. |

```ts
import { printify } from '0-integrations/catalogue/printify';

// In integrations({ ... }):
entries: [printify],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/printify.
const api = await app.open(printify, connectionId, owner);
const answer = await api?.shops.list();
```

## Operations

A key ending in `?` may be missing or null.

### `shops.list`

`GET /shops.json` · [docs](https://developers.printify.com/)

Returns a list, each an object with `id` (an integer), `title?` (a string), `sales_channel?` (a string).

### `products.list`

`GET /shops/{shop_id}/products.json` · [docs](https://developers.printify.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `limit` | query | an integer | no | Results a page, at most 50. |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `visible?` (a boolean), `is_locked?` (a boolean), `blueprint_id?` (an integer), `print_provider_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `products.get`

`GET /shops/{shop_id}/products/{product_id}.json` · [docs](https://developers.printify.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `product_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `visible?` (a boolean), `is_locked?` (a boolean), `blueprint_id?` (an integer), `print_provider_id?` (an integer), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `orders.list`

`GET /shops/{shop_id}/orders.json` · [docs](https://developers.printify.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `limit` | query | an integer | no | Results a page, at most 50. |
| `status` | query | a string | no | An order status (pending, on-hold, in-production, fulfilled, canceled…). |
| `sku` | query | a string | no | Orders holding a product of this SKU. |

Returns an object with `data` (a list, each an object with `id` (a string), `app_order_id?` (a string), `status?` (a string), `total_price?` (an integer), `total_shipping?` (an integer), `total_tax?` (an integer), `created_at?` (a string), `line_items?` (a list, each an object with `product_id?` (a string), `variant_id?` (an integer), `quantity?` (an integer))).

Paged (`page`): a walk reads the records at `data`.

### `orders.get`

`GET /shops/{shop_id}/orders/{order_id}.json` · [docs](https://developers.printify.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shop_id` | path | an integer | yes | A shop of the account, from `shops.list`. |
| `order_id` | path | a string | yes |  |

Returns an object with `id` (a string), `app_order_id?` (a string), `status?` (a string), `total_price?` (an integer), `total_shipping?` (an integer), `total_tax?` (an integer), `created_at?` (a string), `line_items?` (a list, each an object with `product_id?` (a string), `variant_id?` (an integer), `quantity?` (an integer)), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-pfy-signature` header after `sha256=`.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/printify` once `webhooks: { secrets: { printify: secret } }` holds the secret.
