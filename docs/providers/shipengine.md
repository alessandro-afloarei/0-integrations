# ShipStation API (ShipEngine)

Generated from [`src/catalogue/shipengine.ts`](../../src/catalogue/shipengine.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.shipstation.com/apis/shipengine/docs/guides/auth>
- Id: `shipengine`, imported from `0-integrations/catalogue/shipengine`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | API host | the person | `api.shipengine.com` | `api.shipengine.com`, `api.eu.shipengine.com` | The host your account's calls go to: api.shipengine.com, or api.eu.shipengine.com. |
| `apiKey` | API key | the person, secret |  |  | For your own ShipStation API account: its API terms keep a key to the account holder's own application. A production API key from the ShipStation API dashboard (formerly ShipEngine), Production environment; a key starting TEST\_ is a sandbox key, for testing without real costs. Every key reaches all of the account's data: it can also buy labels, postage and freight shipments, void labels for a refund, add funds to carriers and to Shipsurance insurance, schedule pickups, connect and disconnect carrier accounts, cancel shipments, delete warehouses, add webhooks that send the account's data to any address, and make the calls the plan meters (rates, address validation, tracking). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/shipments/list_shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_status` | query | a string, one of `pending`, `processing`, `label_purchased`, `cancelled` | no |  |
| `created_at_start` | query | a string | no | Created at or after this ISO 8601 time. |
| `created_at_end` | query | a string | no | Created at or before this ISO 8601 time. |
| `modified_at_start` | query | a string | no |  |
| `modified_at_end` | query | a string | no |  |
| `sort_by` | query | a string, one of `modified_at`, `created_at` | no |  |
| `page_size` | query | an integer | no | 25 by default. |

Yields each record: an object with `shipment_id` (a string), `shipment_status` (a string), `carrier_id?` (a string), `service_code?` (a string), `warehouse_id?` (a string), `shipment_number?` (a string), `created_at` (a string), `modified_at` (a string).

Paged (`page`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{shipment_id}` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/shipments/get_shipment_by_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_id` | path | a string | yes |  |

Returns an object with `shipment_id` (a string), `shipment_status` (a string), `carrier_id?` (a string), `service_code?` (a string), `warehouse_id?` (a string), `shipment_number?` (a string), `created_at` (a string), `modified_at` (a string), or `null` when it is not found.

### `api.carriers.list(…)`

`GET /carriers` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/carriers/list_carriers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | 25 by default. |

Yields each record: an object with `carrier_id` (a string), `carrier_code?` (a string), `nickname?` (a string), `friendly_name?` (a string), `primary?` (a boolean), `connection_status?` (a string), `disabled_by_billing_plan?` (a boolean).

Paged (`page`), read with `for await`.

### `api.warehouses.list(…)`

`GET /warehouses` · [docs](<https://docs.shipstation.com/apis/shipengine/openapi/warehouses/list_warehouses>)

Returns an object with `warehouses` (a list, each an object with `warehouse_id` (a string), `name?` (a string), `is_default?` (a boolean), `created_at?` (a string)).

## Webhook

RSA (rsa-sha256): the `x-shipengine-rsa-sha256-signature` header is the base64 signature of `{timestamp}.{body}`; the secret is the provider's key set as JSON (`{ "keys": [...] }`), the key used the one whose `kid` the `x-shipengine-rsa-sha256-key-id` header names.
The timestamp, in the `x-shipengine-timestamp` header, is checked for age.
Each delivery is deduped on the body's `data.event_id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/shipengine`.
