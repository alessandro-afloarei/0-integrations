# Flutterwave

Generated from [`src/catalogue/flutterwave.ts`](../../src/catalogue/flutterwave.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.flutterwave.com/v4/docs/authentication>
- Import: `import { flutterwave } from '0-integrations/catalogue/flutterwave'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `f4bexperience.flutterwave.com` | `f4bexperience.flutterwave.com`, `developersandbox-api.flutterwave.com` | Production, or the sandbox for testing: each has its own client ID and secret. |
| `clientId` | Client ID | the user |  |  | Your v4 API credentials, under Settings, then API Keys. |
| `clientSecret` | Client secret | the user, secret |  |  |  |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | 10 by default. |

Yields `{ id: string; email?: string; name?: { first?: string; middle?: string; last?: string }; phone?: { country_code: string; number: string }; address?: { city: string; country: string; line1: string; line2?: string; postal_code: string; state: string }; created_datetime?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.search(…)`

`POST /customers/search` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `size` | query | `integer` | no | 10 by default. |

Yields `{ id: string; email?: string; name?: { first?: string; middle?: string; last?: string }; phone?: { country_code: string; number: string }; address?: { city: string; country: string; line1: string; line2?: string; postal_code: string; state: string }; created_datetime?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; email?: string; name?: { first?: string; middle?: string; last?: string }; phone?: { country_code: string; number: string }; address?: { city: string; country: string; line1: string; line2?: string; postal_code: string; state: string }; created_datetime?: string } }`.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developer.flutterwave.com/v4/api/customer/customers_create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `x-idempotency-key` | header | `string` | yes | 12 to 255 letters and digits, unique per request. |
| `email` | body | `string` | yes |  |
| `name` | body | `{ first?: string; middle?: string; last?: string }` | no |  |
| `phone` | body | `{ country_code: string; number: string }` | no |  |
| `address` | body | `{ city: string; country: string; line1: string; line2?: string; postal_code: string; state: string }` | no |  |

Returns `{ data: { id: string; email?: string; name?: { first?: string; middle?: string; last?: string }; phone?: { country_code: string; number: string }; address?: { city: string; country: string; line1: string; line2?: string; postal_code: string; state: string }; created_datetime?: string } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `x-idempotency-key`.

### `api.charges.list(…)`

`GET /charges` · [docs](<https://developer.flutterwave.com/v4/api/charges/charges_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no |  |
| `reference` | query | `string` | no |  |
| `from` | query | `string` | no | ISO 8601; with `to`. |
| `to` | query | `string` | no | ISO 8601; with `from`. |
| `size` | query | `integer` | no | 10 by default. |

Yields `{ id: string; amount?: number; currency?: string; status?: string; customer_id?: string; reference?: string; description?: string; created_datetime?: string }`.

Paged (`page`), read with `for await`.

### `api.charges.get(…)`

`GET /charges/{id}` · [docs](<https://developer.flutterwave.com/v4/api/charges/charges_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; amount?: number; currency?: string; status?: string; customer_id?: string; reference?: string; description?: string; created_datetime?: string } }`.

### `api.refunds.list(…)`

`GET /refunds` · [docs](<https://developer.flutterwave.com/v4/api/refunds/refunds_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | no | ISO 8601; with `to`. |
| `to` | query | `string` | no | ISO 8601; with `from`. |
| `size` | query | `integer` | no | 10 by default. |

Yields `{ id: string; amount_refunded?: number; status?: string; reason?: string; charge_id?: string; created_datetime?: string }`.

Paged (`page`), read with `for await`.

### `api.refunds.get(…)`

`GET /refunds/{id}` · [docs](<https://developer.flutterwave.com/v4/api/refunds/refunds_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; amount_refunded?: number; status?: string; reason?: string; charge_id?: string; created_datetime?: string } }`.

### `api.settlements.list(…)`

`GET /settlements` · [docs](<https://developer.flutterwave.com/v4/api/settlement/settlement_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | no | ISO 8601; with `to`. |
| `to` | query | `string` | no | ISO 8601; with `from`. |
| `size` | query | `integer` | no | 10 by default. |

Yields `{ id: string; net_amount?: number; gross_amount?: number; currency?: string; status?: string; due_datetime?: string; created_datetime?: string }`.

Paged (`page`), read with `for await`.

### `api.settlements.get(…)`

`GET /settlements/{id}` · [docs](<https://developer.flutterwave.com/v4/api/settlement/settlement_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; net_amount?: number; gross_amount?: number; currency?: string; status?: string; due_datetime?: string; created_datetime?: string } }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `flutterwave-signature`.

Webhook endpoint: `<baseUrl>/webhooks/flutterwave`.
