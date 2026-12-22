# ShipBob

Generated from [`src/catalogue/shipbob.ts`](../../src/catalogue/shipbob.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.shipbob.com/auth.md>
- Import: `import { shipbob } from '0-integrations/catalogue/shipbob'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.shipbob.com/2026-07`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.shipbob` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.shipbob.com/connect/authorize`; the code is exchanged at `https://auth.shipbob.com/connect/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Install the app as your ShipBob account's root user; ShipBob may ask you to name the integration. ShipBob returns your approval as a POST to the app's own redirect address, not in the address bar. Approving lets the app read your channels, orders, products, inventory, fulfillment locations and returns, including each order's recipient name, email, phone and address, gift message and shipments with tracking links, and what ShipBob charges for each return. It keeps that access while you are away (offline access: its refresh lasts 30 days and is renewed each time it is used). A sandbox account cannot connect: this connects to production.”

- Redirect URI: `<baseUrl>/callback/shipbob`.
- Scopes: `channels_read`, `orders_read`, `products_read`, `inventory_read`, `locations_read`, `returns_read`, `offline_access`.
- Refresh: `https://auth.shipbob.com/connect/token`.
- Revoke: client-authenticated `POST https://auth.shipbob.com/connect/revocation` with refresh token, else access token.

### Key

Use `signInWith(shipbob, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal access token | the user, secret | For your own ShipBob account: ShipBob requires OAuth 2, the first way to connect, for an app many accounts use. Generate it as the account's root user under Integrations \> API Tokens. It never expires and has full access to the account: it can also create and cancel orders that ShipBob then fulfils and ships, change where a shipment goes, change products and inventory, create warehouse receiving orders and returns, read billing, and manage webhooks. A sandbox account cannot connect: this connects to production. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.orders.list(…)`

`GET /order` · [docs](<https://developer.shipbob.com/2026-07/api/orders/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Page` | query | `integer` | no | The page of orders to get. |
| `Limit` | query | `integer` | no | Orders a page. |
| `SortOrder` | query | `string` (`Newest`, `Oldest`) | no |  |
| `StartDate` | query | `string` | no | A date and time. |
| `EndDate` | query | `string` | no | A date and time. |
| `LastUpdateStartDate` | query | `string` | no | A date and time. |
| `LastUpdateEndDate` | query | `string` | no | A date and time. |

Returns `{ id: integer; order_number?: string; reference_id?: string; status?: string; created_date?: string; purchase_date?: string; financials?: { total_price?: number }; products?: { id?: integer; sku?: string; quantity?: integer }[] }[]`.

### `api.orders.get(…)`

`GET /order/{orderId}` · [docs](<https://developer.shipbob.com/2026-07/api/orders/get-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `orderId` | path | `integer` | yes |

Returns `{ id: integer; order_number?: string; reference_id?: string; status?: string; created_date?: string; purchase_date?: string; financials?: { total_price?: number }; products?: { id?: integer; sku?: string; quantity?: integer }[] }` (or `null` on 404).

### `api.products.list(…)`

`GET /product` · [docs](<https://developer.shipbob.com/2026-07/api/products/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `PageSize` | query | `integer` | no | Records a page. |
| `Search` | query | `string` | no | Matches a name, SKU, inventory id or product id. |

Returns `{ items?: { id: integer; name?: string; type?: string; created_on?: string; updated_on?: string }[] }`.

### `api.products.get(…)`

`GET /product/{productId}` · [docs](<https://developer.shipbob.com/2026-07/api/products/get-product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `productId` | path | `integer` | yes |

Returns `{ id: integer; name?: string; type?: string; created_on?: string; updated_on?: string }` (or `null` on 404).

### `api.inventory.list(…)`

`GET /inventory-level` · [docs](<https://developer.shipbob.com/2026-07/api/inventory/get-all-inventory-levels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `PageSize` | query | `integer` | no | Records a page. |
| `IsActive` | query | `boolean` | no |  |

Yields `{ inventory_id: integer; name?: string; sku?: string; total_on_hand_quantity?: integer; total_fulfillable_quantity?: integer; total_committed_quantity?: integer; total_sellable_quantity?: integer; total_backordered_quantity?: integer }`.

Paged (`nextUrl`), read with `for await`.

### `api.locations.list(…)`

`GET /location` · [docs](<https://developer.shipbob.com/2026-07/api/locations/get-locations>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `IncludeInactive` | query | `boolean` | no |
| `AccessGranted` | query | `boolean` | no |

Returns `{ id: integer; name?: string; abbreviation?: string; timezone?: string; is_active?: boolean; access_granted?: boolean }[]`.

### `api.returns.list(…)`

`GET /return` · [docs](<https://developer.shipbob.com/2026-07/api/returns/get-return-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Status` | query | `string` | no | Statuses, comma-separated (AwaitingArrival, Arrived, Processing, Completed, Cancelled). |
| `StartDate` | query | `string` | no | A date and time. |
| `EndDate` | query | `string` | no | A date and time. |
| `Limit` | query | `integer` | no | Returns a page. |

Yields `{ id: integer; reference_id?: string; status?: string; return_type?: string; original_shipment_id?: integer; store_order_id?: string; insert_date?: string; completed_date?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.returns.get(…)`

`GET /return/{id}` · [docs](<https://developer.shipbob.com/2026-07/api/returns/get-return-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; reference_id?: string; status?: string; return_type?: string; original_shipment_id?: integer; store_order_id?: string; insert_date?: string; completed_date?: string }` (or `null` on 404).

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/shipbob`.
