# Flutterwave

Generated from [`src/catalogue/flutterwave.ts`](../../src/catalogue/flutterwave.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `flutterwave`, imported from `0-integrations/catalogue/flutterwave`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.flutterwave.com/v4/docs/authentication
- Base URL: `https://{apiHost}`

## Sign-in

### Token

What the person enters is posted to `https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `f4bexperience.flutterwave.com` | `f4bexperience.flutterwave.com`, `developersandbox-api.flutterwave.com` | Production, or the sandbox for testing: each has its own client ID and secret. |
| `clientId` | Client ID | the person |  |  | Your v4 API credentials, under Settings, then API Keys. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { flutterwave } from '0-integrations/catalogue/flutterwave';

// In integrations({ ... }):
entries: [flutterwave],

// The person's form posts { secret: { clientSecret }, values: { apiHost, clientId } } to https://app.example.com/api/integrations/connect/flutterwave.
const api = await app.open(flutterwave, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://developer.flutterwave.com/v4/api/customer/customers_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `customers.search`

`POST /customers/search` · [docs](https://developer.flutterwave.com/v4/api/customer/customers_search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `size` | query | an integer | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `customers.get`

`GET /customers/{id}` · [docs](https://developer.flutterwave.com/v4/api/customer/customers_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

### `customers.create`

`POST /customers` · [docs](https://developer.flutterwave.com/v4/api/customer/customers_create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `x-idempotency-key` | header | a string | yes | 12 to 255 letters and digits, unique per request. |
| `email` | body | a string | yes |  |
| `name` | body | an object with `first?` (a string), `middle?` (a string), `last?` (a string) | no |  |
| `phone` | body | an object with `country_code` (a string), `number` (a string) | no |  |
| `address` | body | an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string) | no |  |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

### `charges.list`

`GET /charges` · [docs](https://developer.flutterwave.com/v4/api/charges/charges_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `reference` | query | a string | no |  |
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `amount?` (a number), `currency?` (a string), `status?` (a string), `customer_id?` (a string), `reference?` (a string), `description?` (a string), `created_datetime?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `charges.get`

`GET /charges/{id}` · [docs](https://developer.flutterwave.com/v4/api/charges/charges_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `amount?` (a number), `currency?` (a string), `status?` (a string), `customer_id?` (a string), `reference?` (a string), `description?` (a string), `created_datetime?` (a string)).

### `refunds.list`

`GET /refunds` · [docs](https://developer.flutterwave.com/v4/api/refunds/refunds_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `amount_refunded?` (a number), `status?` (a string), `reason?` (a string), `charge_id?` (a string), `created_datetime?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `refunds.get`

`GET /refunds/{id}` · [docs](https://developer.flutterwave.com/v4/api/refunds/refunds_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `amount_refunded?` (a number), `status?` (a string), `reason?` (a string), `charge_id?` (a string), `created_datetime?` (a string)).

### `settlements.list`

`GET /settlements` · [docs](https://developer.flutterwave.com/v4/api/settlement/settlement_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `net_amount?` (a number), `gross_amount?` (a number), `currency?` (a string), `status?` (a string), `due_datetime?` (a string), `created_datetime?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `settlements.get`

`GET /settlements/{id}` · [docs](https://developer.flutterwave.com/v4/api/settlement/settlement_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `net_amount?` (a number), `gross_amount?` (a number), `currency?` (a string), `status?` (a string), `due_datetime?` (a string), `created_datetime?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `flutterwave-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/flutterwave` once `webhooks: { secrets: { flutterwave: secret } }` holds the secret.
