# Clover

Generated from [`src/catalogue/clover.ts`](../../src/catalogue/clover.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `clover`, imported from `0-integrations/catalogue/clover`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.clover.com/dev/docs/high-trust-app-auth-flow
- Base URL: `https://{apiHost}/v3/merchants/{merchant_id}`

## Sign-in

### OAuth 2

The person consents at `https://{webHost}/oauth/v2/authorize`; the code is exchanged at `https://{apiHost}/oauth/v2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.clover.com` | `api.clover.com`, `api.eu.clover.com`, `api.la.clover.com` | The merchant's Clover region: North America (api.clover.com), Europe (api.eu.clover.com) or Latin America (api.la.clover.com). |

Before consenting, the person reads: “For a Clover merchant in North America, Europe or Latin America: a merchant in Asia Pacific (Australia, Singapore) or Japan cannot connect, a Payments Plus merchant cannot reach items or orders, and a healthcare merchant in a category Clover restricts cannot install an app that reads customers or inventory. Clover approves the developer's account, then reviews an app before it is published in the Clover App Market. The grant holds every permission the app was given, which the merchant approved when installing it (Read or Write for each data category, such as customers, employees, inventory, merchant, orders and payments), not only the reads this connection makes. In North America, each business location is its own merchant and connects on its own.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://{apiHost}/oauth/v2/refresh`.
- Revoke: none declared.

```ts
import { clover } from '0-integrations/catalogue/clover';

// In integrations({ ... }):
entries: [clover],
oauth: { clover: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/clover; the person starts with a form posted to https://app.example.com/api/integrations/connect/clover.
const api = await app.open(clover, connectionId, owner);
const answer = await api?.items.list();
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

`GET /items` · [docs](https://docs.clover.com/dev/reference/inventorygetitems)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Returns an object with `elements` (a list, each an object with `id` (a string), `name?` (a string), `sku?` (a string), `price?` (an integer), `priceType?` (a string), `hidden?` (a boolean), `available?` (a boolean), `modifiedTime?` (an integer)).

Paged (`offset`): a walk reads the records at `elements`.

### `items.get`

`GET /items/{itemId}` · [docs](https://docs.clover.com/dev/reference/inventorygetitem)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `sku?` (a string), `price?` (an integer), `priceType?` (a string), `hidden?` (a boolean), `available?` (a boolean), `modifiedTime?` (an integer), or null when it is not found.

### `orders.list`

`GET /orders` · [docs](https://docs.clover.com/dev/reference/ordergetorders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Returns an object with `elements` (a list, each an object with `id` (a string), `currency?` (a string), `total?` (an integer), `paymentState?` (a string), `state?` (a string), `createdTime?` (an integer), `modifiedTime?` (an integer)).

Paged (`offset`): a walk reads the records at `elements`.

### `orders.get`

`GET /orders/{orderId}` · [docs](https://docs.clover.com/dev/reference/ordergetorder)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `orderId` | path | a string | yes |  |

Returns an object with `id` (a string), `currency?` (a string), `total?` (an integer), `paymentState?` (a string), `state?` (a string), `createdTime?` (an integer), `modifiedTime?` (an integer), or null when it is not found.

### `customers.list`

`GET /customers` · [docs](https://docs.clover.com/dev/reference/customersgetcustomers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Returns an object with `elements` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `customerSince?` (an integer)).

Paged (`offset`): a walk reads the records at `elements`.

### `customers.get`

`GET /customers/{customerId}` · [docs](https://docs.clover.com/dev/reference/customersgetcustomer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |

Returns an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `customerSince?` (an integer), or null when it is not found.

## Webhook

The `x-clover-auth` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/clover` once `webhooks: { secrets: { clover: secret } }` holds the secret.
