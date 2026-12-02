# ShipStation

Generated from [`src/catalogue/shipstation.ts`](../../src/catalogue/shipstation.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `shipstation`, imported from `0-integrations/catalogue/shipstation`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.shipstation.com/authentication
- Base URL: `https://api.shipstation.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | The ShipStation V2 API key from Settings, API Settings (shown once; one V2 key at a time), on the Standard or Premium plan: Free and Starter include no API access. It has full access to the account: it can also buy labels, postage and freight shipments, void labels (a void asks the carrier for a refund), schedule pickups, create, change, hold and cancel shipments, create fulfillments that notify customers and marketplaces, change products, stock, purchase orders and suppliers, and add webhooks that send the account's data to any address. |

```ts
import { shipstation } from '0-integrations/catalogue/shipstation';

// In integrations({ ... }):
entries: [shipstation],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/shipstation.
const api = await app.open(shipstation, connectionId, owner);
const answer = await api?.shipments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `shipments.list`

`GET /shipments` · [docs](https://docs.shipstation.com/apis/openapi/shipments/list_shipments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_status` | query | a string, one of `pending`, `processing`, `label_purchased`, `cancelled` | no |  |
| `store_id` | query | a string | no |  |
| `created_at_start` | query | a string | no | Created at or after this ISO 8601 time. |
| `created_at_end` | query | a string | no | Created at or before this ISO 8601 time. |
| `modified_at_start` | query | a string | no |  |
| `modified_at_end` | query | a string | no |  |
| `sort_by` | query | a string, one of `modified_at`, `created_at` | no |  |
| `page_size` | query | an integer | no | 25 by default. |

Returns an object with `shipments` (a list, each an object with `shipment_id` (a string), `shipment_status` (a string), `carrier_id?` (a string), `service_code?` (a string), `store_id?` (a string), `shipment_number?` (a string), `created_at` (a string), `modified_at` (a string)).

Paged (`page`): a walk reads the records at `shipments`.

### `shipments.get`

`GET /shipments/{shipment_id}` · [docs](https://docs.shipstation.com/apis/openapi/shipments/get_shipment_by_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_id` | path | a string | yes |  |

Returns an object with `shipment_id` (a string), `shipment_status` (a string), `carrier_id?` (a string), `service_code?` (a string), `store_id?` (a string), `shipment_number?` (a string), `created_at` (a string), `modified_at` (a string), or null when it is not found.

### `carriers.list`

`GET /carriers` · [docs](https://docs.shipstation.com/apis/openapi/carriers/list_carriers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | 25 by default. |

Returns an object with `carriers` (a list, each an object with `carrier_id` (a string), `carrier_code?` (a string), `nickname?` (a string), `friendly_name?` (a string), `primary?` (a boolean), `connection_status?` (a string), `disabled_by_billing_plan?` (a boolean)).

Paged (`page`): a walk reads the records at `carriers`.

### `warehouses.list`

`GET /warehouses` · [docs](https://docs.shipstation.com/apis/openapi/warehouses/list_warehouses)

Returns an object with `warehouses` (a list, each an object with `warehouse_id` (a string), `name?` (a string), `is_default?` (a boolean), `created_at?` (a string)).

### `inventory.list`

`GET /inventory` · [docs](https://docs.shipstation.com/apis/openapi/inventory/getinventorylevels)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sku` | query | a string | no |  |
| `inventory_warehouse_id` | query | a string | no |  |
| `inventory_location_id` | query | a string | no |  |
| `page_size` | query | an integer | no | Records per page. |

Returns an object with `inventory?` (a list, each an object with `sku?` (a string), `on_hand?` (an integer), `allocated?` (an integer), `available?` (an integer), `inventory_warehouse_id?` (a string), `inventory_location_id?` (a string)).

Paged (`nextUrl`): a walk reads the records at `inventory`.

### `products.list`

`GET /products` · [docs](https://docs.shipstation.com/apis/openapi/products/listproducts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sku` | query | a string | no |  |
| `active` | query | a boolean | no |  |
| `page_size` | query | an integer | no | 100 by default. |

Returns an object with `products` (a list, each an object with `product_id` (an integer), `sku?` (a string), `name?` (a string), `active?` (a boolean), `product_type?` (a string), `price?` (an object with `currency?` (a string), `amount?` (a number)), `create_date?` (a string), `modify_date?` (a string)).

Paged (`page`): a walk reads the records at `products`.

### `products.get`

`GET /products/{product_id}` · [docs](https://docs.shipstation.com/apis/openapi/products/getproduct)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `product_id` | path | an integer | yes |  |

Returns an object with `product_id` (an integer), `sku?` (a string), `name?` (a string), `active?` (a boolean), `product_type?` (a string), `price?` (an object with `currency?` (a string), `amount?` (a number)), `create_date?` (a string), `modify_date?` (a string), or null when it is not found.

## Webhook

RSA (rsa-sha256): the `x-shipengine-rsa-sha256-signature` header is the base64 signature of `{timestamp}.{body}`, the secret the provider's public key, or its key set with the key named in `x-shipengine-rsa-sha256-key-id`.
The timestamp, in the `x-shipengine-timestamp` header, is checked for age.
Each delivery is deduped on `data.event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/shipstation` once `webhooks: { secrets: { shipstation: secret } }` holds the secret.
