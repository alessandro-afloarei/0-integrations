# Sendcloud

Generated from [`src/catalogue/sendcloud.ts`](../../src/catalogue/sendcloud.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sendcloud`, imported from `0-integrations/catalogue/sendcloud`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://sendcloud.dev/docs/getting-started/authentication
- Base URL: `https://panel.sendcloud.sc`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `publicKey` | Public key | the person |  |  |  |
| `secretKey` | Secret key | the person, secret |  |  | The Public and Secret keys of a Sendcloud API integration: Settings, Integrations, Sendcloud API, Connect. Over Basic they reach everything the integration may do: they can also create, announce and cancel shipments (announcing creates the label you pay for), import and process orders, manage the product catalog, create returns, schedule pickups, manage tracking notifications and the tracking page, configure carriers and contracts, manage shipping rules, warehouses and brands, connect and manage integrations, create event subscriptions, read invoices, and change organization settings. An integration set to Use OAuth2 authentication refuses them: use the token sign-in. |

```ts
import { sendcloud } from '0-integrations/catalogue/sendcloud';

// In integrations({ ... }):
entries: [sendcloud],

// The person's form posts { secret: { secretKey }, values: { publicKey } } to https://app.example.com/api/integrations/connect/sendcloud.
const api = await app.open(sendcloud, connectionId, owner);
const answer = await api?.orders.list();
```

### Token

What the person enters is posted to `https://account.sendcloud.com/oauth2/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `publicKey` | Public key | the person |  |  |  |
| `secretKey` | Secret key | the person, secret |  |  | The same integration's Public and Secret keys, exchanged for a one-hour token whose scope, api, grants access to the Sendcloud API: everything the keys reach over Basic. The sign-in for an integration set to Use OAuth2 authentication. |

```ts
import { sendcloud } from '0-integrations/catalogue/sendcloud';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(sendcloud, 'token')],

// The person's form posts { secret: { secretKey }, values: { publicKey } } to https://app.example.com/api/integrations/connect/sendcloud.
const api = await app.open(sendcloud, connectionId, owner);
const answer = await api?.orders.list();
```

## Operations

A key ending in `?` may be missing or null.

### `orders.list`

`GET /api/v3/orders` · [docs](https://sendcloud.dev/api/v3/orders/retrieve-a-list-of-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `integration` | query | a string | no | Integration ids, comma-separated. |
| `status` | query | a string | no | An order status, such as unshipped. |
| `order_created_at_min` | query | a string | no | Created on or after this date. |
| `order_created_at_max` | query | a string | no | Created on or before this date. |
| `order_updated_at_min` | query | a string | no |  |
| `order_updated_at_max` | query | a string | no |  |
| `page_size` | query | a number | no | 100 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `order_id` (a string), `order_number` (a string), `created_at?` (a string), `modified_at?` (a string), `order_details` (an object with `integration?` (an object with `id?` (an integer)), `status` (an object with `code` (a string)), `order_created_at` (a string)), `payment_details?` (an object with `total_price?` (an object with `value?` (a number), `currency?` (a string)), `status?` (an object with `code?` (a string)))).

Paged (`linkHeader`): a walk reads the records at `data`.

### `orders.get`

`GET /api/v3/orders/{id}` · [docs](https://sendcloud.dev/api/v3/orders/retrieve-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes | The Sendcloud order id. |

Returns an object with `data` (an object with `id` (a string), `order_id` (a string), `order_number` (a string), `created_at?` (a string), `modified_at?` (a string), `order_details` (an object with `integration?` (an object with `id?` (an integer)), `status` (an object with `code` (a string)), `order_created_at` (a string)), `payment_details?` (an object with `total_price?` (an object with `value?` (a number), `currency?` (a string)), `status?` (an object with `code?` (a string)))), or null when it is not found.

### `shipments.list`

`GET /api/v3/shipments` · [docs](https://sendcloud.dev/api/v3/shipments/retrieve-shipments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_number` | query | a string | no |  |
| `integration_id` | query | a string | no |  |
| `updated_after` | query | a string | no | Updated after this ISO 8601 time. |
| `updated_before` | query | a string | no | Updated before this ISO 8601 time. |
| `page_size` | query | an integer | no | 40 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `order_number?` (a string), `external_reference_id?` (a string), `brand_id?` (an integer), `carrier?` (an object with `code?` (a string), `name?` (a string)), `total_order_price?` (an object with `value?` (a string), `currency?` (a string)), `parcels?` (a list, each an object with `id?` (an integer), `status?` (an object with `code?` (a string), `message?` (a string)), `tracking_number?` (a string), `announced_at?` (a string))).

Paged (`linkHeader`): a walk reads the records at `data`.

### `shipments.get`

`GET /api/v3/shipments/{id}` · [docs](https://sendcloud.dev/api/v3/shipments/retrieve-a-shipment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `order_number?` (a string), `external_reference_id?` (a string), `brand_id?` (an integer), `carrier?` (an object with `code?` (a string), `name?` (a string)), `total_order_price?` (an object with `value?` (a string), `currency?` (a string)), `parcels?` (a list, each an object with `id?` (an integer), `status?` (an object with `code?` (a string), `message?` (a string)), `tracking_number?` (a string), `announced_at?` (a string))), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `sendcloud-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/sendcloud` once `webhooks: { secrets: { sendcloud: secret } }` holds the secret.
