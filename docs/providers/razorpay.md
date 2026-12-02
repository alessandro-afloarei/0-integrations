# Razorpay

Generated from [`src/catalogue/razorpay.ts`](../../src/catalogue/razorpay.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://razorpay.com/docs/api/authentication>
- Id: `razorpay`, imported from `0-integrations/catalogue/razorpay`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.razorpay.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.razorpay` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.razorpay.com/authorize`; the code is exchanged at `https://auth.razorpay.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/razorpay`.
- Scopes asked: `read_only`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.razorpay.com/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.razorpay.com/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(razorpay, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{keyId}` and password `{keySecret}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `keyId` | Key ID | the person |  |  |  |
| `keySecret` | Key secret | the person, secret |  |  | For your own Razorpay account: the key id and secret from API Keys in the Dashboard (live or test mode). A Technology Partner's app for other businesses connects with OAuth 2, as Razorpay requires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://razorpay.com/docs/api/customers/fetch-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `email?` (a string), `contact?` (a string), `gstin?` (a string), `created_at?` (an integer).

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://razorpay.com/docs/api/customers/fetch-with-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `contact?` (a string), `gstin?` (a string), `created_at?` (an integer), or `null` when it is not found.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://razorpay.com/docs/api/payments/invoices/fetch-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |
| `customer_id` | query | a string | no | Only the invoices of this customer. |

Yields each record: an object with `id` (a string), `invoice_number?` (a string), `customer_id?` (a string), `status?` (a string), `amount?` (an integer), `currency?` (a string), `short_url?` (a string), `issued_at?` (an integer).

Paged (`offset`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://razorpay.com/docs/api/payments/invoices/fetch-with-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `invoice_number?` (a string), `customer_id?` (a string), `status?` (a string), `amount?` (an integer), `currency?` (a string), `short_url?` (a string), `issued_at?` (an integer), or `null` when it is not found.

### `api.payments.list(…)`

`GET /payments` · [docs](<https://razorpay.com/docs/api/payments/fetch-all-payments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `method?` (a string), `order_id?` (a string), `captured?` (a boolean), `created_at?` (an integer).

Paged (`offset`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{id}` · [docs](<https://razorpay.com/docs/api/payments/fetch-with-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `status?` (a string), `method?` (a string), `order_id?` (a string), `captured?` (a boolean), `created_at?` (an integer), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |
| `plan_id` | query | a string | no |  |

Yields each record: an object with `id` (a string), `plan_id?` (a string), `customer_id?` (a string), `status?` (a string), `current_start?` (an integer), `current_end?` (an integer), `total_count?` (an integer), `paid_count?` (an integer).

Paged (`offset`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `plan_id?` (a string), `customer_id?` (a string), `status?` (a string), `current_start?` (an integer), `current_end?` (an integer), `total_count?` (an integer), `paid_count?` (an integer), or `null` when it is not found.

### `api.plans.list(…)`

`GET /plans` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-all-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | Records per page: 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `period?` (a string), `interval?` (an integer), `item?` (any JSON value), `created_at?` (an integer).

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-razorpay-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/razorpay`.
