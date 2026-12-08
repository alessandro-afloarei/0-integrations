# Lago

Generated from [`src/catalogue/lago.ts`](../../src/catalogue/lago.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://getlago.com/docs/auth>
- Id: `lago`, imported from `0-integrations/catalogue/lago`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Lago cluster | the person | `api.getlago.com` | `api.getlago.com`, `api.eu.getlago.com` | The cluster your organization is on: api.getlago.com (US) or api.eu.getlago.com (EU). |
| `apiKey` | API key | the person, secret |  |  | An organization API key from Developers, API keys; your organization's keys share one rate limit. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://getlago.com/docs/api-reference/customers/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_id` | query | a string | no |  |
| `search_term` | query | a string | no | Matches the name, first or last name, legal name, external id or email. |
| `per_page` | query | an integer | no | 100 by default, 200 at most. |

Yields each record: an object with `lago_id` (a string), `external_id` (a string), `name?` (a string), `email?` (a string), `legal_name?` (a string), `country?` (a string), `currency?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{external_customer_id}` · [docs](<https://getlago.com/docs/api-reference/customers/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | path | a string | yes | Your own id for the customer. |

Returns an object with `customer` (an object with `lago_id` (a string), `external_id` (a string), `name?` (a string), `email?` (a string), `legal_name?` (a string), `country?` (a string), `currency?` (a string), `created_at?` (a string)), or `null` when it is not found.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://getlago.com/docs/api-reference/customers/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | an object with `external_id` (a string), `name?` (a string), `firstname?` (a string), `lastname?` (a string), `legal_name?` (a string), `email?` (a string), `phone?` (a string), `url?` (a string), `address_line1?` (a string), `address_line2?` (a string), `city?` (a string), `state?` (a string), `zipcode?` (a string), `country?` (a string) | yes | external\_id is your own unique id for the customer; country is ISO 3166-1 alpha-2. |

Returns an object with `customer` (an object with `lago_id` (a string), `external_id` (a string), `name?` (a string), `email?` (a string), `legal_name?` (a string), `country?` (a string), `currency?` (a string), `created_at?` (a string)).

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://getlago.com/docs/api-reference/invoices/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | a string | no | Only this customer's (your own id for the customer). |
| `status` | query | a string, one of `draft`, `finalized`, `failed`, `pending`, `voided` | no |  |
| `per_page` | query | an integer | no | 100 by default, 200 at most. |

Yields each record: an object with `lago_id` (a string), `number?` (a string), `status?` (a string), `payment_status?` (a string), `currency?` (a string), `total_amount_cents?` (an integer), `issuing_date?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{lago_id}` · [docs](<https://getlago.com/docs/api-reference/invoices/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lago_id` | path | a string | yes |  |

Returns an object with `invoice` (an object with `lago_id` (a string), `number?` (a string), `status?` (a string), `payment_status?` (a string), `currency?` (a string), `total_amount_cents?` (an integer), `issuing_date?` (a string), `created_at?` (a string)), or `null` when it is not found.

### `api.payments.list(…)`

`GET /payments` · [docs](<https://getlago.com/docs/api-reference/payments/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | a string | no | Only this customer's (your own id for the customer). |
| `invoice_id` | query | a string | no |  |
| `per_page` | query | an integer | no | 100 by default, 200 at most. |

Yields each record: an object with `lago_id` (a string), `external_customer_id?` (a string), `invoice_ids?` (a list, each a string), `status?` (a string), `payment_status?` (a string), `type?` (a string), `payable_type?` (a string), `lago_payable_id?` (a string).

Paged (`page`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{lago_id}` · [docs](<https://getlago.com/docs/api-reference/payments/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lago_id` | path | a string | yes |  |

Returns an object with `payment` (an object with `lago_id` (a string), `external_customer_id?` (a string), `invoice_ids?` (a list, each a string), `status?` (a string), `payment_status?` (a string), `type?` (a string), `payable_type?` (a string), `lago_payable_id?` (a string)), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://getlago.com/docs/api-reference/subscriptions/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | a string | no | Only this customer's (your own id for the customer). |
| `plan_code` | query | a string | no |  |
| `per_page` | query | an integer | no | 100 by default, 200 at most. |

Yields each record: an object with `lago_id` (a string), `external_id` (a string), `external_customer_id?` (a string), `name?` (a string), `plan_code?` (a string), `status?` (a string), `started_at?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{external_id}` · [docs](<https://getlago.com/docs/api-reference/subscriptions/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_id` | path | a string | yes | Your own id for the subscription. |
| `status` | query | a string, one of `active`, `terminated`, `pending`, `canceled`, `incomplete` | no | "By default, this endpoint only returns `active` subscriptions": another status here. |

Returns an object with `subscription` (an object with `lago_id` (a string), `external_id` (a string), `external_customer_id?` (a string), `name?` (a string), `plan_code?` (a string), `status?` (a string), `started_at?` (a string), `created_at?` (a string)), or `null` when it is not found.

### `api.plans.list(…)`

`GET /plans` · [docs](<https://getlago.com/docs/api-reference/plans/get-all-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 100 by default, 200 at most. |

Yields each record: an object with `lago_id` (a string), `name?` (a string), `code?` (a string), `description?` (a string), `interval?` (a string), `amount_cents?` (an integer), `amount_currency?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/lago`.
