# Sendcloud

Generated from [`src/catalogue/sendcloud.ts`](../../src/catalogue/sendcloud.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://sendcloud.dev/docs/getting-started/authentication>
- Import: `import { sendcloud } from '0-integrations/catalogue/sendcloud'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://panel.sendcloud.sc`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{publicKey}` and password `{secretKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `publicKey` | Public key | the user |  |
| `secretKey` | Secret key | the user, secret | The Public and Secret keys of a Sendcloud API integration: Settings, Integrations, Sendcloud API, Connect. Over Basic they reach everything the integration may do: they can also create, announce and cancel shipments (announcing creates the label you pay for), import and process orders, manage the product catalog, create returns, schedule pickups, manage tracking notifications and the tracking page, configure carriers and contracts, manage shipping rules, warehouses and brands, connect and manage integrations, create event subscriptions, read invoices, and change organization settings. An integration set to Use OAuth2 authentication refuses them: use the token sign-in. |

### Token

Use `signInWith(sendcloud, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://account.sendcloud.com/oauth2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `publicKey` | Public key | the user |  |
| `secretKey` | Secret key | the user, secret | The same integration's Public and Secret keys, exchanged for a one-hour token whose scope, api, grants access to the Sendcloud API: everything the keys reach over Basic. The sign-in for an integration set to Use OAuth2 authentication. |

- Scopes: `api`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.orders.list(…)`

`GET /api/v3/orders` · [docs](<https://sendcloud.dev/api/v3/orders/retrieve-a-list-of-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `integration` | query | `string` | no | Integration ids, comma-separated. |
| `status` | query | `string` | no | An order status, such as unshipped. |
| `order_created_at_min` | query | `string` | no | Created on or after this date. |
| `order_created_at_max` | query | `string` | no | Created on or before this date. |
| `order_updated_at_min` | query | `string` | no |  |
| `order_updated_at_max` | query | `string` | no |  |
| `page_size` | query | `number` | no | 100 by default. |

Yields `{ id: string; order_id: string; order_number: string; created_at?: string; modified_at?: string; order_details: { integration?: { id?: integer }; status: { code: string }; order_created_at: string }; payment_details?: { total_price?: { value?: number; currency?: string }; status?: { code?: string } } }`.

Paged (`linkHeader`), read with `for await`.

### `api.orders.get(…)`

`GET /api/v3/orders/{id}` · [docs](<https://sendcloud.dev/api/v3/orders/retrieve-an-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes | The Sendcloud order id. |

Returns `{ data: { id: string; order_id: string; order_number: string; created_at?: string; modified_at?: string; order_details: { integration?: { id?: integer }; status: { code: string }; order_created_at: string }; payment_details?: { total_price?: { value?: number; currency?: string }; status?: { code?: string } } } }` (or `null` on 404).

### `api.shipments.list(…)`

`GET /api/v3/shipments` · [docs](<https://sendcloud.dev/api/v3/shipments/retrieve-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_number` | query | `string` | no |  |
| `integration_id` | query | `string` | no |  |
| `updated_after` | query | `string` | no | Updated after this ISO 8601 time. |
| `updated_before` | query | `string` | no | Updated before this ISO 8601 time. |
| `page_size` | query | `integer` | no | 40 by default. |

Yields `{ id: string; order_number?: string; external_reference_id?: string; brand_id?: integer; carrier?: { code?: string; name?: string }; total_order_price?: { value?: string; currency?: string }; parcels?: { id?: integer; status?: { code?: string; message?: string }; tracking_number?: string; announced_at?: string }[] }`.

Paged (`linkHeader`), read with `for await`.

### `api.shipments.get(…)`

`GET /api/v3/shipments/{id}` · [docs](<https://sendcloud.dev/api/v3/shipments/retrieve-a-shipment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; order_number?: string; external_reference_id?: string; brand_id?: integer; carrier?: { code?: string; name?: string }; total_order_price?: { value?: string; currency?: string }; parcels?: { id?: integer; status?: { code?: string; message?: string }; tracking_number?: string; announced_at?: string }[] } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `sendcloud-signature`.

Webhook endpoint: `<baseUrl>/webhooks/sendcloud`.
