# Clover

Generated from [`src/catalogue/clover.ts`](../../src/catalogue/clover.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.clover.com/dev/docs/high-trust-app-auth-flow>
- Import: `import { clover } from '0-integrations/catalogue/clover'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v3/merchants/{merchant_id}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.clover` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{webHost}/oauth/v2/authorize`; the code is exchanged at `https://{apiHost}/oauth/v2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.clover.com` | `api.clover.com`, `api.eu.clover.com`, `api.la.clover.com` | The merchant's Clover region: North America (api.clover.com), Europe (api.eu.clover.com) or Latin America (api.la.clover.com). |

- `{webHost}`: host from `apiHost` (`api.clover.com` → `www.clover.com`, `api.eu.clover.com` → `www.eu.clover.com`, `api.la.clover.com` → `www.la.clover.com`).
- `{merchant_id}`: kept at sign-in from the callback's `merchant_id`.

Before consenting, the user reads: “For a Clover merchant in North America, Europe or Latin America: a merchant in Asia Pacific (Australia, Singapore) or Japan cannot connect, a Payments Plus merchant cannot reach items or orders, and a healthcare merchant in a category Clover restricts cannot install an app that reads customers or inventory. Clover approves the developer's account, then reviews an app before it is published in the Clover App Market. The grant holds every permission the app was given, which the merchant approved when installing it (Read or Write for each data category, such as customers, employees, inventory, merchant, orders and payments), not only the reads this connection makes. In North America, each business location is its own merchant and connects on its own.”

- Redirect URI: `<baseUrl>/callback/clover`.
- Scopes: none.
- Refresh: `https://{apiHost}/oauth/v2/refresh`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

`GET /items` · [docs](<https://docs.clover.com/dev/reference/inventorygetitems>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; name?: string; sku?: string; price?: integer; priceType?: string; hidden?: boolean; available?: boolean; modifiedTime?: integer }`.

Paged (`offset`), read with `for await`.

### `api.items.get(…)`

`GET /items/{itemId}` · [docs](<https://docs.clover.com/dev/reference/inventorygetitem>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `itemId` | path | `string` | yes |

Returns `{ id: string; name?: string; sku?: string; price?: integer; priceType?: string; hidden?: boolean; available?: boolean; modifiedTime?: integer }` (or `null` on 404).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.clover.com/dev/reference/ordergetorders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; currency?: string; total?: integer; paymentState?: string; state?: string; createdTime?: integer; modifiedTime?: integer }`.

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{orderId}` · [docs](<https://docs.clover.com/dev/reference/ordergetorder>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `orderId` | path | `string` | yes |

Returns `{ id: string; currency?: string; total?: integer; paymentState?: string; state?: string; createdTime?: integer; modifiedTime?: integer }` (or `null` on 404).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.clover.com/dev/reference/customersgetcustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; firstName?: string; lastName?: string; customerSince?: integer }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customerId}` · [docs](<https://docs.clover.com/dev/reference/customersgetcustomer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customerId` | path | `string` | yes |

Returns `{ id: string; firstName?: string; lastName?: string; customerSince?: integer }` (or `null` on 404).

## Webhook

Header `x-clover-auth` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/clover`.
