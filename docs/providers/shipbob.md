# ShipBob

Generated from [`src/catalogue/shipbob.ts`](../../src/catalogue/shipbob.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.shipbob.com/auth.md>
- Id: `shipbob`, imported from `0-integrations/catalogue/shipbob`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.shipbob.com/2026-07`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.shipbob` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.shipbob.com/connect/authorize`; the code is exchanged at `https://auth.shipbob.com/connect/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Install the app as your ShipBob account's root user; ShipBob may ask you to name the integration. ShipBob returns your approval as a POST to the app's own redirect address, not in the address bar. Approving lets the app read your channels, orders, products, inventory, fulfillment locations and returns, including each order's recipient name, email, phone and address, gift message and shipments with tracking links, and what ShipBob charges for each return. It keeps that access while you are away (offline access: its refresh lasts 30 days and is renewed each time it is used). A sandbox account cannot connect: this connects to production.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/shipbob`.
- Scopes asked: `channels_read`, `orders_read`, `products_read`, `inventory_read`, `locations_read`, `returns_read`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.shipbob.com/connect/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.shipbob.com/connect/revocation`, with the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(shipbob, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal access token | the person, secret |  |  | For your own ShipBob account: ShipBob requires OAuth 2, the first way to connect, for an app many accounts use. Generate it as the account's root user under Integrations \> API Tokens. It never expires and has full access to the account: it can also create and cancel orders that ShipBob then fulfils and ships, change where a shipment goes, change products and inventory, create warehouse receiving orders and returns, read billing, and manage webhooks. A sandbox account cannot connect: this connects to production. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.orders.list(…)`

`GET /order` · [docs](<https://developer.shipbob.com/2026-07/api/orders/get-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Page` | query | an integer | no | The page of orders to get. |
| `Limit` | query | an integer | no | Orders a page. |
| `SortOrder` | query | a string, one of `Newest`, `Oldest` | no |  |
| `StartDate` | query | a string | no | A date and time. |
| `EndDate` | query | a string | no | A date and time. |
| `LastUpdateStartDate` | query | a string | no | A date and time. |
| `LastUpdateEndDate` | query | a string | no | A date and time. |

Returns a list, each an object with `id` (an integer), `order_number?` (a string), `reference_id?` (a string), `status?` (a string), `created_date?` (a string), `purchase_date?` (a string), `financials?` (an object with `total_price?` (a number)), `products?` (a list, each an object with `id?` (an integer), `sku?` (a string), `quantity?` (an integer)).

### `api.orders.get(…)`

`GET /order/{orderId}` · [docs](<https://developer.shipbob.com/2026-07/api/orders/get-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `orderId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `order_number?` (a string), `reference_id?` (a string), `status?` (a string), `created_date?` (a string), `purchase_date?` (a string), `financials?` (an object with `total_price?` (a number)), `products?` (a list, each an object with `id?` (an integer), `sku?` (a string), `quantity?` (an integer)), or `null` when it is not found.

### `api.products.list(…)`

`GET /product` · [docs](<https://developer.shipbob.com/2026-07/api/products/get-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `PageSize` | query | an integer | no | Records a page. |
| `Search` | query | a string | no | Matches a name, SKU, inventory id or product id. |

Returns an object with `items?` (a list, each an object with `id` (an integer), `name?` (a string), `type?` (a string), `created_on?` (a string), `updated_on?` (a string)).

### `api.products.get(…)`

`GET /product/{productId}` · [docs](<https://developer.shipbob.com/2026-07/api/products/get-product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `type?` (a string), `created_on?` (a string), `updated_on?` (a string), or `null` when it is not found.

### `api.inventory.list(…)`

`GET /inventory-level` · [docs](<https://developer.shipbob.com/2026-07/api/inventory/get-all-inventory-levels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `PageSize` | query | an integer | no | Records a page. |
| `IsActive` | query | a boolean | no |  |

Yields each record: an object with `inventory_id` (an integer), `name?` (a string), `sku?` (a string), `total_on_hand_quantity?` (an integer), `total_fulfillable_quantity?` (an integer), `total_committed_quantity?` (an integer), `total_sellable_quantity?` (an integer), `total_backordered_quantity?` (an integer).

Paged (`nextUrl`), read with `for await`.

### `api.locations.list(…)`

`GET /location` · [docs](<https://developer.shipbob.com/2026-07/api/locations/get-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `IncludeInactive` | query | a boolean | no |  |
| `AccessGranted` | query | a boolean | no |  |

Returns a list, each an object with `id` (an integer), `name?` (a string), `abbreviation?` (a string), `timezone?` (a string), `is_active?` (a boolean), `access_granted?` (a boolean).

### `api.returns.list(…)`

`GET /return` · [docs](<https://developer.shipbob.com/2026-07/api/returns/get-return-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Status` | query | a string | no | Statuses, comma-separated (AwaitingArrival, Arrived, Processing, Completed, Cancelled). |
| `StartDate` | query | a string | no | A date and time. |
| `EndDate` | query | a string | no | A date and time. |
| `Limit` | query | an integer | no | Returns a page. |

Yields each record: an object with `id` (an integer), `reference_id?` (a string), `status?` (a string), `return_type?` (a string), `original_shipment_id?` (an integer), `store_order_id?` (a string), `insert_date?` (a string), `completed_date?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.returns.get(…)`

`GET /return/{id}` · [docs](<https://developer.shipbob.com/2026-07/api/returns/get-return-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `reference_id?` (a string), `status?` (a string), `return_type?` (a string), `original_shipment_id?` (an integer), `store_order_id?` (a string), `insert_date?` (a string), `completed_date?` (a string), or `null` when it is not found.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/shipbob`.
