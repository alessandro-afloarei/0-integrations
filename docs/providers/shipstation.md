# ShipStation

Generated from [`src/catalogue/shipstation.ts`](../../src/catalogue/shipstation.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.shipstation.com/authentication>
- Import: `import { shipstation } from '0-integrations/catalogue/shipstation'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.shipstation.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | The ShipStation V2 API key from Settings, API Settings (shown once; one V2 key at a time), on the Standard or Premium plan: Free and Starter include no API access. It has full access to the account: it can also buy labels, postage and freight shipments, void labels (a void asks the carrier for a refund), schedule pickups, create, change, hold and cancel shipments, create fulfillments that notify customers and marketplaces, change products, stock, purchase orders and suppliers, and add webhooks that send the account's data to any address. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.shipstation.com/apis/openapi/shipments/list_shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_status` | query | `string` (`pending`, `processing`, `label_purchased`, `cancelled`) | no |  |
| `store_id` | query | `string` | no |  |
| `created_at_start` | query | `string` | no | Created at or after this ISO 8601 time. |
| `created_at_end` | query | `string` | no | Created at or before this ISO 8601 time. |
| `modified_at_start` | query | `string` | no |  |
| `modified_at_end` | query | `string` | no |  |
| `sort_by` | query | `string` (`modified_at`, `created_at`) | no |  |
| `page_size` | query | `integer` | no | 25 by default. |

Yields `{ shipment_id: string; shipment_status: string; carrier_id?: string; service_code?: string; store_id?: string; shipment_number?: string; created_at: string; modified_at: string }`.

Paged (`page`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{shipment_id}` · [docs](<https://docs.shipstation.com/apis/openapi/shipments/get_shipment_by_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `shipment_id` | path | `string` | yes |

Returns `{ shipment_id: string; shipment_status: string; carrier_id?: string; service_code?: string; store_id?: string; shipment_number?: string; created_at: string; modified_at: string }` (or `null` on 404).

### `api.carriers.list(…)`

`GET /carriers` · [docs](<https://docs.shipstation.com/apis/openapi/carriers/list_carriers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | 25 by default. |

Yields `{ carrier_id: string; carrier_code?: string; nickname?: string; friendly_name?: string; primary?: boolean; connection_status?: string; disabled_by_billing_plan?: boolean }`.

Paged (`page`), read with `for await`.

### `api.warehouses.list(…)`

`GET /warehouses` · [docs](<https://docs.shipstation.com/apis/openapi/warehouses/list_warehouses>)

Returns `{ warehouses: { warehouse_id: string; name?: string; is_default?: boolean; created_at?: string }[] }`.

### `api.inventory.list(…)`

`GET /inventory` · [docs](<https://docs.shipstation.com/apis/openapi/inventory/getinventorylevels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sku` | query | `string` | no |  |
| `inventory_warehouse_id` | query | `string` | no |  |
| `inventory_location_id` | query | `string` | no |  |
| `page_size` | query | `integer` | no | Records per page. |

Yields `{ sku?: string; on_hand?: integer; allocated?: integer; available?: integer; inventory_warehouse_id?: string; inventory_location_id?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.products.list(…)`

`GET /products` · [docs](<https://docs.shipstation.com/apis/openapi/products/listproducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sku` | query | `string` | no |  |
| `active` | query | `boolean` | no |  |
| `page_size` | query | `integer` | no | 100 by default. |

Yields `{ product_id: integer; sku?: string; name?: string; active?: boolean; product_type?: string; price?: { currency?: string; amount?: number }; create_date?: string; modify_date?: string }`.

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /products/{product_id}` · [docs](<https://docs.shipstation.com/apis/openapi/products/getproduct>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `product_id` | path | `integer` | yes |

Returns `{ product_id: integer; sku?: string; name?: string; active?: boolean; product_type?: string; price?: { currency?: string; amount?: number }; create_date?: string; modify_date?: string }` (or `null` on 404).

## Webhook

RSA (rsa-sha256): `x-shipengine-rsa-sha256-signature` is the base64 signature of `{timestamp}.{body}`; secret is JWKS JSON (`{ "keys": [...] }`) matched by `kid` from `x-shipengine-rsa-sha256-key-id`.
Timestamp in `x-shipengine-timestamp` (checked for age).
Deduped on body `data.event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/shipstation`.
