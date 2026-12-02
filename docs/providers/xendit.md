# Xendit

Generated from [`src/catalogue/xendit.ts`](../../src/catalogue/xendit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.xendit.co/apidocs/quick-setup>
- Id: `xendit`, imported from `0-integrations/catalogue/xendit`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.xendit.co`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{secretKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `secretKey` | Secret API key | the person, secret |  |  | A secret key from Settings, then API Keys, in test or live mode, with the Transaction Read permission, which sign-in reads, and Write where your calls create or update customers. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.search(…)`

`GET /customers` · [docs](<https://docs.xendit.co/apidocs/get-customers-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `reference_id` | query | a string | yes | Your identifier for the customer. |

Returns an object with `data` (a list, each an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string)).

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://docs.xendit.co/apidocs/get-customer-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.xendit.co/apidocs/create-customer-request>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `reference_id` | body | a string | yes | Your identifier for the customer. |
| `type` | body | a string, one of `INDIVIDUAL`, `BUSINESS` | yes |  |
| `individual_detail` | body | an object with `given_names` (a string), `surname?` (a string) | no | Required when type is INDIVIDUAL. |
| `business_detail` | body | an object with `business_name` (a string), `trading_name?` (a string) | no | Required when type is BUSINESS. |
| `email` | body | a string | no |  |
| `mobile_number` | body | a string | no | E.164 or a local format. |
| `phone_number` | body | a string | no | E.164 or a local format. |
| `description` | body | a string | no |  |

Returns an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string).

### `api.customers.update(…)`

`PATCH /customers/{customer_id}` · [docs](<https://docs.xendit.co/apidocs/update-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |
| `individual_detail` | body | an object with `given_names` (a string), `surname?` (a string) | no | Required when type is INDIVIDUAL. |
| `business_detail` | body | an object with `business_name` (a string), `trading_name?` (a string) | no | Required when type is BUSINESS. |
| `email` | body | a string | no |  |
| `mobile_number` | body | a string | no | E.164 or a local format. |
| `phone_number` | body | a string | no | E.164 or a local format. |
| `description` | body | a string | no |  |

Returns an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string).

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://docs.xendit.co/apidocs/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | a string | no | PAYMENT, REFUND, DISBURSEMENT and more. |
| `statuses` | query | a string, one of `PENDING`, `SUCCESS`, `FAILED`, `VOIDED`, `REVERSED` | no |  |
| `reference_id` | query | a string | no | An exact match, case sensitive. |
| `currency` | query | a string | no |  |
| `created[gte]` | query | a string | no |  |
| `created[lte]` | query | a string | no |  |
| `limit` | query | a number | no | 10 by default. |

Yields each record: an object with `id` (a string), `type?` (a string), `status?` (a string), `reference_id?` (a string), `currency?` (a string), `amount?` (a number), `created?` (a string), `updated?` (a string).

Paged (`last`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://docs.xendit.co/apidocs/get-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `reference_id?` (a string), `currency?` (a string), `amount?` (a number), `created?` (a string), `updated?` (a string).

## Webhook

The `x-callback-token` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/xendit`.
