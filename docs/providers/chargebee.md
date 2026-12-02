# Chargebee

Generated from [`src/catalogue/chargebee.ts`](../../src/catalogue/chargebee.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `chargebee`, imported from `0-integrations/catalogue/chargebee`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://apidocs.chargebee.com/docs/api/auth
- Base URL: `https://{site}.chargebee.com/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `site` | Site name | the person |  |  | Your Chargebee site name, the part before .chargebee.com (such as acme-test). A test site and a live site are two sites, each with its own keys. |
| `apiKey` | API key | the person, secret |  |  | From Settings, Configure Chargebee, API Keys and Webhooks. A Read-only: All key reads everything here; a Read-only: Restricted key reads invoices and transactions only with read-only access to transactional data, and items with read-only access to the Product Catalog. Creating a customer needs a full-access key, which reaches every resource, payments included. |

```ts
import { chargebee } from '0-integrations/catalogue/chargebee';

// In integrations({ ... }):
entries: [chargebee],

// The person's form posts { secret: { apiKey }, values: { site } } to https://app.example.com/api/integrations/connect/chargebee.
const api = await app.open(chargebee, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://apidocs.chargebee.com/docs/api/customers/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |
| `email[is]` | query | a string | no | Only the customers with this email. |

Returns an object with `list` (a list, each an object with `customer` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `company?` (a string), `phone?` (a string), `created_at` (an integer), `updated_at?` (an integer))).

Paged (`cursor`): a walk reads the records at `list`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://apidocs.chargebee.com/docs/api/customers/retrieve-a-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `customer` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `company?` (a string), `phone?` (a string), `created_at` (an integer), `updated_at?` (an integer)), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://apidocs.chargebee.com/docs/api/customers/create-a-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | form | a string | no | Chargebee makes one when left out. |
| `first_name` | form | a string | no |  |
| `last_name` | form | a string | no |  |
| `email` | form | a string | no | Configured email notifications are sent to this email address: a site that has switched on its "Customer created" welcome email (Welcome email for customer creation) emails it when this call creates the customer. |
| `phone` | form | a string | no |  |
| `company` | form | a string | no |  |

Returns an object with `customer` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `company?` (a string), `phone?` (a string), `created_at` (an integer), `updated_at?` (an integer)).

### `invoices.list`

`GET /invoices` · [docs](https://apidocs.chargebee.com/docs/api/invoices/list-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `list` (a list, each an object with `invoice` (an object with `id` (a string), `customer_id` (a string), `subscription_id?` (a string), `status` (a string), `date?` (an integer), `total?` (an integer), `amount_due?` (an integer), `currency_code` (a string))).

Paged (`cursor`): a walk reads the records at `list`.

### `invoices.get`

`GET /invoices/{invoice_id}` · [docs](https://apidocs.chargebee.com/docs/api/invoices/retrieve-an-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes |  |

Returns an object with `invoice` (an object with `id` (a string), `customer_id` (a string), `subscription_id?` (a string), `status` (a string), `date?` (an integer), `total?` (an integer), `amount_due?` (an integer), `currency_code` (a string)), or null when it is not found.

### `transactions.list`

`GET /transactions` · [docs](https://apidocs.chargebee.com/docs/api/transactions/list-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `list` (a list, each an object with `transaction` (an object with `id` (a string), `customer_id?` (a string), `subscription_id?` (a string), `type` (a string), `date?` (an integer), `amount?` (an integer), `currency_code` (a string), `status?` (a string))).

Paged (`cursor`): a walk reads the records at `list`.

### `transactions.get`

`GET /transactions/{transaction_id}` · [docs](https://apidocs.chargebee.com/docs/api/transactions/retrieve-a-transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `transaction` (an object with `id` (a string), `customer_id?` (a string), `subscription_id?` (a string), `type` (a string), `date?` (an integer), `amount?` (an integer), `currency_code` (a string), `status?` (a string)), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://apidocs.chargebee.com/docs/api/subscriptions/list-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `list` (a list, each an object with `subscription` (an object with `id` (a string), `customer_id` (a string), `status` (a string), `currency_code` (a string), `current_term_end?` (an integer), `created_at?` (an integer), `updated_at?` (an integer))).

Paged (`cursor`): a walk reads the records at `list`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://apidocs.chargebee.com/docs/api/subscriptions/retrieve-a-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `subscription` (an object with `id` (a string), `customer_id` (a string), `status` (a string), `currency_code` (a string), `current_term_end?` (an integer), `created_at?` (an integer), `updated_at?` (an integer)), or null when it is not found.

### `items.list`

`GET /items` · [docs](https://apidocs.chargebee.com/docs/api/items/list-items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `list` (a list, each an object with `item` (an object with `id` (a string), `name` (a string), `description?` (a string), `status?` (a string), `type` (a string), `item_family_id?` (a string), `updated_at?` (an integer))).

Paged (`cursor`): a walk reads the records at `list`.

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/chargebee` once `webhooks: { secrets: { chargebee: secret } }` holds the secret.
