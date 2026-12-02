# Shippo

Generated from [`src/catalogue/shippo.ts`](../../src/catalogue/shippo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `shippo`, imported from `0-integrations/catalogue/shippo`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.goshippo.com/o-auth-integrations/o-auth
- Base URL: `https://api.goshippo.com`

## Sign-in

### OAuth 2

The person consents at `https://goshippo.com/oauth/authorize`; the code is exchanged at `https://goshippo.com/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Shippo account: Shippo's terms keep an account to its own internal use, and a platform whose users connect their own Shippo accounts uses OAuth 2, the first way to connect. Create it under API Configuration, Developer keys, in the Shippo portal: a live key (shippo_live_) reads your live data, a test key (shippo_test_) only test data. No Shippo page says a key can be narrowed: it gives direct access to your Shippo account, so a live key can also buy labels and batches charged to your account (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage addresses, webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns. Shippo shows a key once; delete it in the portal to end it. |

Before consenting, the person reads: “Shippo gives an app its client only after a partner request to its sales team, with every callback URL registered in advance. You may be asked to register or sign in to a Shippo account and to add billing details. Its only scope gives the app full access to your Shippo account: it can also buy labels and batches (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns.”

- Scopes asked: `*`.
- Refresh: a grant with a refresh token is refreshed at `https://goshippo.com/oauth/access_token`.
- Revoke: none declared.

```ts
import { shippo } from '0-integrations/catalogue/shippo';

// In integrations({ ... }):
entries: [shippo],
oauth: { shippo: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/shippo; the person starts with a form posted to https://app.example.com/api/integrations/connect/shippo.
const api = await app.open(shippo, connectionId, owner);
const answer = await api?.orders.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Shippo account: Shippo's terms keep an account to its own internal use, and a platform whose users connect their own Shippo accounts uses OAuth 2, the first way to connect. Create it under API Configuration, Developer keys, in the Shippo portal: a live key (shippo_live_) reads your live data, a test key (shippo_test_) only test data. No Shippo page says a key can be narrowed: it gives direct access to your Shippo account, so a live key can also buy labels and batches charged to your account (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage addresses, webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns. Shippo shows a key once; delete it in the portal to end it. |

```ts
import { shippo } from '0-integrations/catalogue/shippo';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(shippo, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/shippo.
const api = await app.open(shippo, connectionId, owner);
const answer = await api?.orders.list();
```

## Operations

A key ending in `?` may be missing or null.

### `orders.list`

`GET /orders` · [docs](https://docs.goshippo.com/api-reference/orders/list-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_status[]` | query | a string, one of `UNKNOWN`, `AWAITPAY`, `PAID`, `REFUNDED`, `CANCELLED`, `PARTIALLY_FULFILLED`, `SHIPPED` | no |  |
| `start_date` | query | a string | no | Placed after this ISO 8601 UTC time. |
| `end_date` | query | a string | no | Placed before this ISO 8601 UTC time. |
| `results` | query | an integer | no | Records per page: 25 by default, at most 100. |

Returns an object with `results` (a list, each an object with `object_id` (a string), `order_number?` (a string), `order_status?` (a string), `placed_at` (a string), `currency?` (a string), `total_price?` (a string), `shop_app?` (a string), `line_items?` (a list, each an object with `object_id?` (a string), `title?` (a string), `sku?` (a string), `quantity?` (an integer), `total_price?` (a string))).

Paged (`nextUrl`): a walk reads the records at `results`.

### `orders.get`

`GET /orders/{OrderId}` · [docs](https://docs.goshippo.com/api-reference/orders/retrieve-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `OrderId` | path | a string | yes |  |

Returns an object with `object_id` (a string), `order_number?` (a string), `order_status?` (a string), `placed_at` (a string), `currency?` (a string), `total_price?` (a string), `shop_app?` (a string), `line_items?` (a list, each an object with `object_id?` (a string), `title?` (a string), `sku?` (a string), `quantity?` (an integer), `total_price?` (a string)).

### `shipments.list`

`GET /shipments` · [docs](https://docs.goshippo.com/api-reference/shipments/list-all-shipments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object_created_gte` | query | a string | no | Created at or after this time; a range of 90 days at most. |
| `object_created_lte` | query | a string | no | Created at or before this time. |
| `results` | query | an integer | no | Records per page: 25 by default, at most 100. |

Returns an object with `results` (a list, each an object with `object_id` (a string), `status` (a string), `object_created` (a string), `object_updated?` (a string), `shipment_date?` (a string), `carrier_accounts?` (a list, each a string), `test?` (a boolean)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `shipments.get`

`GET /shipments/{ShipmentId}` · [docs](https://docs.goshippo.com/api-reference/shipments/retrieve-a-shipment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ShipmentId` | path | a string | yes |  |

Returns an object with `object_id` (a string), `status` (a string), `object_created` (a string), `object_updated?` (a string), `shipment_date?` (a string), `carrier_accounts?` (a list, each a string), `test?` (a boolean).

### `carrierAccounts.list`

`GET /carrier_accounts` · [docs](https://docs.goshippo.com/api-reference/carrier-accounts/list-all-carrier-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `carrier` | query | a string | no | A carrier token, such as usps. |
| `results` | query | an integer | no | Records per page: 5 by default, at most 100. |

Returns an object with `results` (a list, each an object with `object_id` (a string), `carrier` (a string), `carrier_name?` (a string), `active?` (a boolean), `is_shippo_account?` (a boolean), `test?` (a boolean)).

Paged (`nextUrl`): a walk reads the records at `results`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `shippo-auth-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is signed, its age not compared.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/shippo` once `webhooks: { secrets: { shippo: secret } }` holds the secret.
