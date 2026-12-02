# Tiendanube

Generated from [`src/catalogue/tiendanube.ts`](../../src/catalogue/tiendanube.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `tiendanube`, imported from `0-integrations/catalogue/tiendanube`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://nuvemshop.dev/en-US/api/authentication
- Base URL: `https://api.tiendanube.com/2026-11/{userId}`

## Sign-in

### OAuth 2

The person consents at `https://www.tiendanube.com/apps/{clientId}/authorize`; the code is exchanged at `https://www.tiendanube.com/apps/authorize/token`.

Before consenting, the person reads: “The store owner approves the scopes the app set in Tiendanube's Partners Portal: read_products, read_orders and read_customers for these reads. Orders show buyers' names, emails, phones, identification numbers and addresses; customers their names, emails, phones, identification numbers and addresses. The token does not expire: a new connection of the same app to the store, or uninstalling the app, ends it. A public app is listed after Tiendanube's homologation.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://www.tiendanube.com/apps/authorize/token`.
- Revoke: none declared.

```ts
import { tiendanube } from '0-integrations/catalogue/tiendanube';

// In integrations({ ... }):
entries: [tiendanube],
oauth: { tiendanube: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/tiendanube; the person starts with a form posted to https://app.example.com/api/integrations/connect/tiendanube.
const api = await app.open(tiendanube, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /products` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Returns a list, each an object with `id` (an integer), `brand?` (a string), `published?` (a boolean), `visibility?` (a string), `requires_shipping?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `products.get`

`GET /products/{id}` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `brand?` (a string), `published?` (a boolean), `visibility?` (a string), `requires_shipping?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

### `orders.list`

`GET /orders` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `created_at_min` | query | a string | no | Orders created after this ISO 8601 date. |
| `created_at_max` | query | a string | no | Orders created before this ISO 8601 date. |
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Returns a list, each an object with `id` (an integer), `status?` (a string), `payment_status?` (a string), `total?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string), `customer?` (an object with `id?` (an integer)).

Paged (`linkHeader`): a walk reads each answer.

### `orders.get`

`GET /orders/{id}` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `payment_status?` (a string), `total?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string), `customer?` (an object with `id?` (an integer)).

### `customers.list`

`GET /customers` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `customers.get`

`GET /customers/{id}` · [docs](https://nuvemshop.dev/en-US/api/resources/2026-11/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-linkedstore-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/tiendanube` once `webhooks: { secrets: { tiendanube: secret } }` holds the secret.
