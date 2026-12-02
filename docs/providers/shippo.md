# Shippo

Generated from [`src/catalogue/shippo.ts`](../../src/catalogue/shippo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.goshippo.com/o-auth-integrations/o-auth>
- Id: `shippo`, imported from `0-integrations/catalogue/shippo`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.goshippo.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.shippo` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://goshippo.com/oauth/authorize`; the code is exchanged at `https://goshippo.com/oauth/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Shippo gives an app its client only after a partner request to its sales team, with every callback URL registered in advance. You may be asked to register or sign in to a Shippo account and to add billing details. Its only scope gives the app full access to your Shippo account: it can also buy labels and batches (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/shippo`.
- Scopes asked: `*`.
- Refresh: a grant with a refresh token is refreshed at `https://goshippo.com/oauth/access_token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(shippo, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header as `ShippoToken {apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Shippo account: Shippo's terms keep an account to its own internal use, and a platform whose users connect their own Shippo accounts uses OAuth 2, the first way to connect. Create it under API Configuration, Developer keys, in the Shippo portal: a live key (shippo\_live\_) reads your live data, a test key (shippo\_test\_) only test data. No Shippo page says a key can be narrowed: it gives direct access to your Shippo account, so a live key can also buy labels and batches charged to your account (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage addresses, webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns. Shippo shows a key once; delete it in the portal to end it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://docs.goshippo.com/api-reference/orders/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_status[]` | query | a string, one of `UNKNOWN`, `AWAITPAY`, `PAID`, `REFUNDED`, `CANCELLED`, `PARTIALLY_FULFILLED`, `SHIPPED` | no |  |
| `start_date` | query | a string | no | Placed after this ISO 8601 UTC time. |
| `end_date` | query | a string | no | Placed before this ISO 8601 UTC time. |
| `results` | query | an integer | no | Records per page: 25 by default, at most 100. |

Yields each record: an object with `object_id` (a string), `order_number?` (a string), `order_status?` (a string), `placed_at` (a string), `currency?` (a string), `total_price?` (a string), `shop_app?` (a string), `line_items?` (a list, each an object with `object_id?` (a string), `title?` (a string), `sku?` (a string), `quantity?` (an integer), `total_price?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{OrderId}` · [docs](<https://docs.goshippo.com/api-reference/orders/retrieve-an-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `OrderId` | path | a string | yes |  |

Returns an object with `object_id` (a string), `order_number?` (a string), `order_status?` (a string), `placed_at` (a string), `currency?` (a string), `total_price?` (a string), `shop_app?` (a string), `line_items?` (a list, each an object with `object_id?` (a string), `title?` (a string), `sku?` (a string), `quantity?` (an integer), `total_price?` (a string)).

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.goshippo.com/api-reference/shipments/list-all-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object_created_gte` | query | a string | no | Created at or after this time; a range of 90 days at most. |
| `object_created_lte` | query | a string | no | Created at or before this time. |
| `results` | query | an integer | no | Records per page: 25 by default, at most 100. |

Yields each record: an object with `object_id` (a string), `status` (a string), `object_created` (a string), `object_updated?` (a string), `shipment_date?` (a string), `carrier_accounts?` (a list, each a string), `test?` (a boolean).

Paged (`nextUrl`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{ShipmentId}` · [docs](<https://docs.goshippo.com/api-reference/shipments/retrieve-a-shipment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ShipmentId` | path | a string | yes |  |

Returns an object with `object_id` (a string), `status` (a string), `object_created` (a string), `object_updated?` (a string), `shipment_date?` (a string), `carrier_accounts?` (a list, each a string), `test?` (a boolean).

### `api.carrierAccounts.list(…)`

`GET /carrier_accounts` · [docs](<https://docs.goshippo.com/api-reference/carrier-accounts/list-all-carrier-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `carrier` | query | a string | no | A carrier token, such as usps. |
| `results` | query | an integer | no | Records per page: 5 by default, at most 100. |

Yields each record: an object with `object_id` (a string), `carrier` (a string), `carrier_name?` (a string), `active?` (a boolean), `is_shippo_account?` (a boolean), `test?` (a boolean).

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `shippo-auth-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is signed, its age not compared.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/shippo`.
