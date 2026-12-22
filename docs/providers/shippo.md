# Shippo

Generated from [`src/catalogue/shippo.ts`](../../src/catalogue/shippo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.goshippo.com/o-auth-integrations/o-auth>
- Import: `import { shippo } from '0-integrations/catalogue/shippo'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.goshippo.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.shippo` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://goshippo.com/oauth/authorize`; the code is exchanged at `https://goshippo.com/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Shippo gives an app its client only after a partner request to its sales team, with every callback URL registered in advance. You may be asked to register or sign in to a Shippo account and to add billing details. Its only scope gives the app full access to your Shippo account: it can also buy labels and batches (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns.”

- Redirect URI: `<baseUrl>/callback/shippo`.
- Scopes: `*`.
- Refresh: `https://goshippo.com/oauth/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(shippo, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `ShippoToken {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Shippo account: Shippo's terms keep an account to its own internal use, and a platform whose users connect their own Shippo accounts uses OAuth 2, the first way to connect. Create it under API Configuration, Developer keys, in the Shippo portal: a live key (shippo\_live\_) reads your live data, a test key (shippo\_test\_) only test data. No Shippo page says a key can be narrowed: it gives direct access to your Shippo account, so a live key can also buy labels and batches charged to your account (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage addresses, webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns. Shippo shows a key once; delete it in the portal to end it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.goshippo.com/api-reference/orders/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_status[]` | query | `string` (`UNKNOWN`, `AWAITPAY`, `PAID`, `REFUNDED`, `CANCELLED`, `PARTIALLY_FULFILLED`, `SHIPPED`) | no |  |
| `start_date` | query | `string` | no | Placed after this ISO 8601 UTC time. |
| `end_date` | query | `string` | no | Placed before this ISO 8601 UTC time. |
| `results` | query | `integer` | no | Records per page: 25 by default, at most 100. |

Yields `{ object_id: string; order_number?: string; order_status?: string; placed_at: string; currency?: string; total_price?: string; shop_app?: string; line_items?: { object_id?: string; title?: string; sku?: string; quantity?: integer; total_price?: string }[] }`.

Paged (`nextUrl`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{OrderId}` · [docs](<https://docs.goshippo.com/api-reference/orders/retrieve-an-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `OrderId` | path | `string` | yes |

Returns `{ object_id: string; order_number?: string; order_status?: string; placed_at: string; currency?: string; total_price?: string; shop_app?: string; line_items?: { object_id?: string; title?: string; sku?: string; quantity?: integer; total_price?: string }[] }`.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.goshippo.com/api-reference/shipments/list-all-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object_created_gte` | query | `string` | no | Created at or after this time; a range of 90 days at most. |
| `object_created_lte` | query | `string` | no | Created at or before this time. |
| `results` | query | `integer` | no | Records per page: 25 by default, at most 100. |

Yields `{ object_id: string; status: string; object_created: string; object_updated?: string; shipment_date?: string; carrier_accounts?: string[]; test?: boolean }`.

Paged (`nextUrl`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{ShipmentId}` · [docs](<https://docs.goshippo.com/api-reference/shipments/retrieve-a-shipment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ShipmentId` | path | `string` | yes |

Returns `{ object_id: string; status: string; object_created: string; object_updated?: string; shipment_date?: string; carrier_accounts?: string[]; test?: boolean }`.

### `api.carrierAccounts.list(…)`

`GET /carrier_accounts` · [docs](<https://docs.goshippo.com/api-reference/carrier-accounts/list-all-carrier-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `carrier` | query | `string` | no | A carrier token, such as usps. |
| `results` | query | `integer` | no | Records per page: 5 by default, at most 100. |

Yields `{ object_id: string; carrier: string; carrier_name?: string; active?: boolean; is_shippo_account?: boolean; test?: boolean }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `shippo-auth-signature`, any `v1` piece.
Timestamp in `t` piece (signed, age unchecked).

Webhook endpoint: `<baseUrl>/webhooks/shippo`.
