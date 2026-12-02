# Mercado Pago

Generated from [`src/catalogue/mercadopago.ts`](../../src/catalogue/mercadopago.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mercadopago`, imported from `0-integrations/catalogue/mercadopago`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.mercadopago.com.ar/developers/en/docs/checkout-api-payments/additional-content/security/oauth/creation
- Base URL: `https://api.mercadopago.com`

## Sign-in

### OAuth 2

The person consents at `https://auth.mercadopago.com/authorization`; the code is exchanged at `https://api.mercadopago.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access Token | the person, secret |  |  | For your own Mercado Pago account: the production Access Token of your application, under Your integrations, then Credentials. An app for other sellers connects with the OAuth 2 sign-in. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.mercadopago.com/oauth/token`.
- Revoke: none declared.

```ts
import { mercadopago } from '0-integrations/catalogue/mercadopago';

// In integrations({ ... }):
entries: [mercadopago],
oauth: { mercadopago: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/mercadopago; the person starts with a form posted to https://app.example.com/api/integrations/connect/mercadopago.
const api = await app.open(mercadopago, connectionId, owner);
const answer = await api?.customers.search({ email: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access Token | the person, secret |  |  | For your own Mercado Pago account: the production Access Token of your application, under Your integrations, then Credentials. An app for other sellers connects with the OAuth 2 sign-in. |

```ts
import { mercadopago } from '0-integrations/catalogue/mercadopago';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(mercadopago, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/mercadopago.
const api = await app.open(mercadopago, connectionId, owner);
const answer = await api?.customers.search({ email: … });
```

## Operations

A key ending in `?` may be missing or null.

### `customers.search`

`GET /v1/customers/search` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/search-customer/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | yes |  |

Returns an object with `results?` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (an object with `area_code?` (a string), `number?` (a string)), `description?` (a string), `date_created?` (a string), `date_last_updated?` (a string)).

### `customers.get`

`GET /v1/customers/{id}` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/get-customer/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (an object with `area_code?` (a string), `number?` (a string)), `description?` (a string), `date_created?` (a string), `date_last_updated?` (a string).

### `customers.create`

`POST /v1/customers` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/customers/create-customer/post)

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

### `payments.search`

`GET /v1/payments/search` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/search-payments/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string, one of `date_approved`, `date_created`, `date_last_updated`, `id`, `money_release_date` | yes |  |
| `criteria` | query | a string, one of `asc`, `desc` | yes |  |
| `external_reference` | query | a string | yes |  |
| `range` | query | a string | no | The date field the interval reads; date_created when left out. |
| `begin_date` | query | a string | no | A relative date (NOW-30DAYS), or an ISO 8601 date; NOW-3MONTHS when left out. |
| `end_date` | query | a string | no | A relative date (NOW-XDAYS), or an ISO 8601 date; NOW when left out. |
| `collector.id` | query | a string | no | The page marks it required; its own examples leave it out. |
| `payer.id` | query | a string | no | The page marks it required; its own examples leave it out. |

Returns the answer as the provider sends it: the entry declares no shape.

### `payments.get`

`GET /v1/payments/{id}` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/checkout-api-payments/get-payment/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |

Returns an object with `id` (a number), `status?` (a string), `status_detail?` (a string), `date_created?` (a string), `transaction_amount?` (a number), `currency_id?` (a string), `description?` (a string), `external_reference?` (a string).

### `preapprovals.search`

`GET /preapproval/search` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payer_email` | query | a string | no |  |
| `status` | query | a string | no |  |
| `preapproval_plan_id` | query | a string | no |  |
| `limit` | query | a number | no |  |

Returns an object with `results?` (a list, each an object with `id` (a string), `status?` (a string), `reason?` (a string), `payer_id?` (a number), `preapproval_plan_id?` (a string), `next_payment_date?` (a string), `date_created?` (a string), `last_modified?` (a string)).

Paged (`offset`): a walk reads the records at `results`.

### `plans.search`

`GET /preapproval_plan/search` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/search-preapproval-plan/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no |  |
| `q` | query | a string | no | Free search. |
| `limit` | query | a number | no |  |

Returns an object with `results?` (a list, each an object with `id` (a string), `status?` (a string), `reason?` (a string), `auto_recurring?` (an object with `frequency?` (a number), `frequency_type?` (a string), `transaction_amount?` (a number), `currency_id?` (a string)), `subscribed?` (a number), `date_created?` (a string), `last_modified?` (a string)).

Paged (`offset`): a walk reads the records at `results`.

### `preapprovals.get`

`GET /preapproval/{id}` · [docs](https://www.mercadopago.com.ar/developers/en/reference/online-payments/subscriptions/get-preapproval/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `reason?` (a string), `payer_id?` (a number), `preapproval_plan_id?` (a string), `next_payment_date?` (a string), `date_created?` (a string), `last_modified?` (a string).
