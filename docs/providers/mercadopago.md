# Mercado Pago

Generated from [`src/catalogue/mercadopago.ts`](../../src/catalogue/mercadopago.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/creation>
- Id: `mercadopago`, imported from `0-integrations/catalogue/mercadopago`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercadopago.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.mercadopago` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.mercadopago.com/authorization`; the code is exchanged at `https://api.mercadopago.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/mercadopago`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.mercadopago.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(mercadopago, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access Token | the person, secret |  |  | For your own Mercado Pago account: the production Access Token of your application, under Your integrations, then Credentials. An app for other sellers connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.search(…)`

`GET /v1/customers/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/search-customer/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | yes |  |

Returns an object with `results?` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (an object with `area_code?` (a string), `number?` (a string)), `description?` (a string), `date_created?` (a string), `date_last_updated?` (a string)).

### `api.customers.get(…)`

`GET /v1/customers/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/get-customer/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (an object with `area_code?` (a string), `number?` (a string)), `description?` (a string), `date_created?` (a string), `date_last_updated?` (a string).

### `api.customers.create(…)`

`POST /v1/customers` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/create-customer/post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `phone` | body | an object with `area_code?` (a string), `number?` (a string) | no |  |
| `identification` | body | an object with `type?` (a string), `number?` (a string) | no |  |
| `address` | body | an object with `zip_code?` (a string), `street_name?` (a string), `street_number?` (a number) | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (an object with `area_code?` (a string), `number?` (a string)), `description?` (a string), `date_created?` (a string), `date_last_updated?` (a string).

### `api.payments.search(…)`

`GET /v1/payments/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/search-payments/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string, one of `date_approved`, `date_created`, `date_last_updated`, `id`, `money_release_date` | yes |  |
| `criteria` | query | a string, one of `asc`, `desc` | yes |  |
| `external_reference` | query | a string | yes |  |
| `range` | query | a string | no | The date field the interval reads; date\_created when left out. |
| `begin_date` | query | a string | no | A relative date (NOW-30DAYS), or an ISO 8601 date; NOW-3MONTHS when left out. |
| `end_date` | query | a string | no | A relative date (NOW-XDAYS), or an ISO 8601 date; NOW when left out. |
| `collector.id` | query | a string | no | The page marks it required; its own examples leave it out. |
| `payer.id` | query | a string | no | The page marks it required; its own examples leave it out. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.payments.get(…)`

`GET /v1/payments/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/get-payment/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |

Returns an object with `id` (a number), `status?` (a string), `status_detail?` (a string), `date_created?` (a string), `transaction_amount?` (a number), `currency_id?` (a string), `description?` (a string), `external_reference?` (a string).

### `api.preapprovals.search(…)`

`GET /preapproval/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payer_email` | query | a string | no |  |
| `status` | query | a string | no |  |
| `preapproval_plan_id` | query | a string | no |  |
| `limit` | query | a number | no |  |

Yields each record: an object with `id` (a string), `status?` (a string), `reason?` (a string), `payer_id?` (a number), `preapproval_plan_id?` (a string), `next_payment_date?` (a string), `date_created?` (a string), `last_modified?` (a string).

Paged (`offset`), read with `for await`.

### `api.plans.search(…)`

`GET /preapproval_plan/search` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval-plan/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no |  |
| `q` | query | a string | no | Free search. |
| `limit` | query | a number | no |  |

Yields each record: an object with `id` (a string), `status?` (a string), `reason?` (a string), `auto_recurring?` (an object with `frequency?` (a number), `frequency_type?` (a string), `transaction_amount?` (a number), `currency_id?` (a string)), `subscribed?` (a number), `date_created?` (a string), `last_modified?` (a string).

Paged (`offset`), read with `for await`.

### `api.preapprovals.get(…)`

`GET /preapproval/{id}` · [docs](<https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/get-preapproval/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `reason?` (a string), `payer_id?` (a number), `preapproval_plan_id?` (a string), `next_payment_date?` (a string), `date_created?` (a string), `last_modified?` (a string).
