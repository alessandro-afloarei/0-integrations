# Mercado Pago

Generated from [`src/catalogue/mercadopago.ts`](../../src/catalogue/mercadopago.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/creation>
- Import: `import { mercadopago } from '0-integrations/catalogue/mercadopago'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercadopago.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.mercadopago` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.mercadopago.com/authorization`; the code is exchanged at `https://api.mercadopago.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/mercadopago`.
- Scopes: none.
- Refresh: `https://api.mercadopago.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(mercadopago, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access Token | the user, secret | For your own Mercado Pago account: the production Access Token of your application, under Your integrations, then Credentials. An app for other sellers connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.search(…)`

`GET /v1/customers/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/search-customer/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `email` | query | `string` | yes |

Returns `{ results?: { id: string; email?: string; first_name?: string; last_name?: string; phone?: { area_code?: string; number?: string }; description?: string; date_created?: string; date_last_updated?: string }[] }`.

### `api.customers.get(…)`

`GET /v1/customers/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/get-customer/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; phone?: { area_code?: string; number?: string }; description?: string; date_created?: string; date_last_updated?: string }`.

### `api.customers.create(…)`

`POST /v1/customers` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/create-customer/post>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `email` | body | `string` | yes |
| `first_name` | body | `string` | no |
| `last_name` | body | `string` | no |
| `phone` | body | `{ area_code?: string; number?: string }` | no |
| `identification` | body | `{ type?: string; number?: string }` | no |
| `address` | body | `{ zip_code?: string; street_name?: string; street_number?: number }` | no |
| `description` | body | `string` | no |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; phone?: { area_code?: string; number?: string }; description?: string; date_created?: string; date_last_updated?: string }`.

### `api.payments.search(…)`

`GET /v1/payments/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/search-payments/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` (`date_approved`, `date_created`, `date_last_updated`, `id`, `money_release_date`) | yes |  |
| `criteria` | query | `string` (`asc`, `desc`) | yes |  |
| `external_reference` | query | `string` | yes |  |
| `range` | query | `string` | no | The date field the interval reads; date\_created when left out. |
| `begin_date` | query | `string` | no | A relative date (NOW-30DAYS), or an ISO 8601 date; NOW-3MONTHS when left out. |
| `end_date` | query | `string` | no | A relative date (NOW-XDAYS), or an ISO 8601 date; NOW when left out. |
| `collector.id` | query | `string` | no | The page marks it required; its own examples leave it out. |
| `payer.id` | query | `string` | no | The page marks it required; its own examples leave it out. |

Returns provider response as-is (or `null` when empty).

### `api.payments.get(…)`

`GET /v1/payments/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/get-payment/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `number` | yes |

Returns `{ id: number; status?: string; status_detail?: string; date_created?: string; transaction_amount?: number; currency_id?: string; description?: string; external_reference?: string }`.

### `api.preapprovals.search(…)`

`GET /preapproval/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `payer_email` | query | `string` | no |
| `status` | query | `string` | no |
| `preapproval_plan_id` | query | `string` | no |
| `limit` | query | `number` | no |

Yields `{ id: string; status?: string; reason?: string; payer_id?: number; preapproval_plan_id?: string; next_payment_date?: string; date_created?: string; last_modified?: string }`.

Paged (`offset`), read with `for await`.

### `api.plans.search(…)`

`GET /preapproval_plan/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval-plan/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no |  |
| `q` | query | `string` | no | Free search. |
| `limit` | query | `number` | no |  |

Yields `{ id: string; status?: string; reason?: string; auto_recurring?: { frequency?: number; frequency_type?: string; transaction_amount?: number; currency_id?: string }; subscribed?: number; date_created?: string; last_modified?: string }`.

Paged (`offset`), read with `for await`.

### `api.preapprovals.get(…)`

`GET /preapproval/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/get-preapproval/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; status?: string; reason?: string; payer_id?: number; preapproval_plan_id?: string; next_payment_date?: string; date_created?: string; last_modified?: string }`.
