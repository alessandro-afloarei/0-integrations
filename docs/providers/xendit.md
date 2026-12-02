# Xendit

Generated from [`src/catalogue/xendit.ts`](../../src/catalogue/xendit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `xendit`, imported from `0-integrations/catalogue/xendit`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.xendit.co/apidocs/quick-setup
- Base URL: `https://api.xendit.co`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `secretKey` | Secret API key | the person, secret |  |  | A secret key from Settings, then API Keys, in test or live mode, with the Transaction Read permission, which sign-in reads, and Write where your calls create or update customers. |

```ts
import { xendit } from '0-integrations/catalogue/xendit';

// In integrations({ ... }):
entries: [xendit],

// The person's form posts { secret: { secretKey } } to https://app.example.com/api/integrations/connect/xendit.
const api = await app.open(xendit, connectionId, owner);
const answer = await api?.customers.search({ reference_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `customers.search`

`GET /customers` · [docs](https://docs.xendit.co/apidocs/get-customers-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `reference_id` | query | a string | yes | Your identifier for the customer. |

Returns an object with `data` (a list, each an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string)).

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://docs.xendit.co/apidocs/get-customer-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `reference_id?` (a string), `type?` (a string), `email?` (a string), `individual_detail?` (an object with `given_names?` (a string), `surname?` (a string)), `business_detail?` (an object with `business_name?` (a string)), `created?` (a string), `updated?` (a string).

### `customers.create`

`POST /customers` · [docs](https://docs.xendit.co/apidocs/create-customer-request)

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

### `customers.update`

`PATCH /customers/{customer_id}` · [docs](https://docs.xendit.co/apidocs/update-customer)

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

### `transactions.list`

`GET /transactions` · [docs](https://docs.xendit.co/apidocs/list-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | a string | no | PAYMENT, REFUND, DISBURSEMENT and more. |
| `statuses` | query | a string, one of `PENDING`, `SUCCESS`, `FAILED`, `VOIDED`, `REVERSED` | no |  |
| `reference_id` | query | a string | no | An exact match, case sensitive. |
| `currency` | query | a string | no |  |
| `created[gte]` | query | a string | no |  |
| `created[lte]` | query | a string | no |  |
| `limit` | query | a number | no | 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `status?` (a string), `reference_id?` (a string), `currency?` (a string), `amount?` (a number), `created?` (a string), `updated?` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `transactions.get`

`GET /transactions/{transaction_id}` · [docs](https://docs.xendit.co/apidocs/get-transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `reference_id?` (a string), `currency?` (a string), `amount?` (a number), `created?` (a string), `updated?` (a string).

## Webhook

The `x-callback-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/xendit` once `webhooks: { secrets: { xendit: secret } }` holds the secret.
