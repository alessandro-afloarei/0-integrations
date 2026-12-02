# Flutterwave

Generated from [`src/catalogue/flutterwave.ts`](../../src/catalogue/flutterwave.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.flutterwave.com/v4/docs/authentication>
- Id: `flutterwave`, imported from `0-integrations/catalogue/flutterwave`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `f4bexperience.flutterwave.com` | `f4bexperience.flutterwave.com`, `developersandbox-api.flutterwave.com` | Production, or the sandbox for testing: each has its own client ID and secret. |
| `clientId` | Client ID | the person |  |  | Your v4 API credentials, under Settings, then API Keys. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.search(…)`

`POST /customers/search` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `size` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `x-idempotency-key` | header | a string | yes | 12 to 255 letters and digits, unique per request. |
| `email` | body | a string | yes |  |
| `name` | body | an object with `first?` (a string), `middle?` (a string), `last?` (a string) | no |  |
| `phone` | body | an object with `country_code` (a string), `number` (a string) | no |  |
| `address` | body | an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string) | no |  |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `name?` (an object with `first?` (a string), `middle?` (a string), `last?` (a string)), `phone?` (an object with `country_code` (a string), `number` (a string)), `address?` (an object with `city` (a string), `country` (a string), `line1` (a string), `line2?` (a string), `postal_code` (a string), `state` (a string)), `created_datetime?` (a string)).

### `api.charges.list(…)`

`GET /charges` · [docs](<https://developer.flutterwave.com/v4/api/charges/charges_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `reference` | query | a string | no |  |
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `amount?` (a number), `currency?` (a string), `status?` (a string), `customer_id?` (a string), `reference?` (a string), `description?` (a string), `created_datetime?` (a string).

Paged (`page`), read with `for await`.

### `api.charges.get(…)`

`GET /charges/{id}` · [docs](<https://developer.flutterwave.com/v4/api/charges/charges_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `amount?` (a number), `currency?` (a string), `status?` (a string), `customer_id?` (a string), `reference?` (a string), `description?` (a string), `created_datetime?` (a string)).

### `api.refunds.list(…)`

`GET /refunds` · [docs](<https://developer.flutterwave.com/v4/api/refunds/refunds_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `amount_refunded?` (a number), `status?` (a string), `reason?` (a string), `charge_id?` (a string), `created_datetime?` (a string).

Paged (`page`), read with `for await`.

### `api.refunds.get(…)`

`GET /refunds/{id}` · [docs](<https://developer.flutterwave.com/v4/api/refunds/refunds_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `amount_refunded?` (a number), `status?` (a string), `reason?` (a string), `charge_id?` (a string), `created_datetime?` (a string)).

### `api.settlements.list(…)`

`GET /settlements` · [docs](<https://developer.flutterwave.com/v4/api/settlement/settlement_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | ISO 8601; with `to`. |
| `to` | query | a string | no | ISO 8601; with `from`. |
| `size` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `net_amount?` (a number), `gross_amount?` (a number), `currency?` (a string), `status?` (a string), `due_datetime?` (a string), `created_datetime?` (a string).

Paged (`page`), read with `for await`.

### `api.settlements.get(…)`

`GET /settlements/{id}` · [docs](<https://developer.flutterwave.com/v4/api/settlement/settlement_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `net_amount?` (a number), `gross_amount?` (a number), `currency?` (a string), `status?` (a string), `due_datetime?` (a string), `created_datetime?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `flutterwave-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/flutterwave`.
