# ShipStation API (ShipEngine)

Generated from [`src/catalogue/shipengine.ts`](../../src/catalogue/shipengine.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.shipstation.com/apis/shipengine/docs/guides/auth>
- Import: `import { shipengine } from '0-integrations/catalogue/shipengine'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | API host | the user | `api.shipengine.com` | `api.shipengine.com`, `api.eu.shipengine.com` | The host your account's calls go to: api.shipengine.com, or api.eu.shipengine.com. |
| `apiKey` | API key | the user, secret |  |  | For your own ShipStation API account: its API terms keep a key to the account holder's own application. A production API key from the ShipStation API dashboard (formerly ShipEngine), Production environment; a key starting TEST\_ is a sandbox key, for testing without real costs. Every key reaches all of the account's data: it can also buy labels, postage and freight shipments, void labels for a refund, add funds to carriers and to Shipsurance insurance, schedule pickups, connect and disconnect carrier accounts, cancel shipments, delete warehouses, add webhooks that send the account's data to any address, and make the calls the plan meters (rates, address validation, tracking). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/shipments/list_shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_status` | query | `string` (`pending`, `processing`, `label_purchased`, `cancelled`) | no |  |
| `created_at_start` | query | `string` | no | Created at or after this ISO 8601 time. |
| `created_at_end` | query | `string` | no | Created at or before this ISO 8601 time. |
| `modified_at_start` | query | `string` | no |  |
| `modified_at_end` | query | `string` | no |  |
| `sort_by` | query | `string` (`modified_at`, `created_at`) | no |  |
| `page_size` | query | `integer` | no | 25 by default. |

Yields `{ shipment_id: string; shipment_status: string; carrier_id?: string; service_code?: string; warehouse_id?: string; shipment_number?: string; created_at: string; modified_at: string }`.

Paged (`page`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{shipment_id}` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/shipments/get_shipment_by_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `shipment_id` | path | `string` | yes |

Returns `{ shipment_id: string; shipment_status: string; carrier_id?: string; service_code?: string; warehouse_id?: string; shipment_number?: string; created_at: string; modified_at: string }` (or `null` on 404).

### `api.carriers.list(…)`

`GET /carriers` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/carriers/list_carriers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | 25 by default. |

Yields `{ carrier_id: string; carrier_code?: string; nickname?: string; friendly_name?: string; primary?: boolean; connection_status?: string; disabled_by_billing_plan?: boolean }`.

Paged (`page`), read with `for await`.

### `api.warehouses.list(…)`

`GET /warehouses` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/warehouses/list_warehouses>)

Returns `{ warehouses: { warehouse_id: string; name?: string; is_default?: boolean; created_at?: string }[] }`.

## Webhook

RSA (rsa-sha256): `x-shipengine-rsa-sha256-signature` is the base64 signature of `{timestamp}.{body}`; secret is JWKS JSON (`{ "keys": [...] }`) matched by `kid` from `x-shipengine-rsa-sha256-key-id`.
Timestamp in `x-shipengine-timestamp` (checked for age).
Deduped on body `data.event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/shipengine`.
