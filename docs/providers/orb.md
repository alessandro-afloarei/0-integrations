# Orb

Generated from [`src/catalogue/orb.ts`](../../src/catalogue/orb.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `orb`, imported from `0-integrations/catalogue/orb`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.withorb.com/api-reference/availability/check-availability
- Base URL: `https://api.withorb.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API key issued in Orb's web application. |

```ts
import { orb } from '0-integrations/catalogue/orb';

// In integrations({ ... }):
entries: [orb],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/orb.
const api = await app.open(orb, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://docs.withorb.com/api-reference/customer/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, 100 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `external_customer_id?` (a string), `name?` (a string), `email?` (a string), `currency?` (a string), `timezone?` (a string), `created_at?` (a string), `balance?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `customers.get`

`GET /customers/{customer_id}` · [docs](https://docs.withorb.com/api-reference/customer/fetch-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `external_customer_id?` (a string), `name?` (a string), `email?` (a string), `currency?` (a string), `timezone?` (a string), `created_at?` (a string), `balance?` (a string), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://docs.withorb.com/api-reference/customer/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `email` | body | a string | yes | Orb's address for the customer's notifications and receipts. |
| `external_customer_id` | body | a string | no | Your own id for the customer, usable as its alias. |
| `timezone` | body | a string | no | An IANA zone; it cannot be changed after the create. |
| `billing_address` | body | an object with `country` (a string), `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string) | no |  |
| `shipping_address` | body | an object with `country` (a string), `line1?` (a string), `line2?` (a string), `city?` (a string), `state?` (a string), `postal_code?` (a string) | no |  |

Returns an object with `id` (a string), `external_customer_id?` (a string), `name?` (a string), `email?` (a string), `currency?` (a string), `timezone?` (a string), `created_at?` (a string), `balance?` (a string).

### `invoices.list`

`GET /invoices` · [docs](https://docs.withorb.com/api-reference/invoice/list-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `external_customer_id` | query | a string | no |  |
| `subscription_id` | query | a string | no |  |
| `status` | query | a string, one of `draft`, `issued`, `paid`, `synced`, `void` | no | Without it, "this only returns invoices that are issued, paid, or synced": drafts only with draft. |
| `limit` | query | an integer | no | 20 by default, 100 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `invoice_number?` (a string), `status?` (a string), `customer?` (an object with `id?` (a string), `external_customer_id?` (a string)), `currency?` (a string), `total?` (a string), `due_date?` (a string), `created_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `invoices.get`

`GET /invoices/{invoice_id}` · [docs](https://docs.withorb.com/api-reference/invoice/fetch-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes |  |

Returns an object with `id` (a string), `invoice_number?` (a string), `status?` (a string), `customer?` (an object with `id?` (a string), `external_customer_id?` (a string)), `currency?` (a string), `total?` (a string), `due_date?` (a string), `created_at?` (a string), or null when it is not found.

### `invoices.create`

`POST /invoices` · [docs](https://docs.withorb.com/api-reference/invoice/create-a-one-off-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | body | a string | no |  |
| `external_customer_id` | body | a string | no |  |
| `currency` | body | a string | yes | ISO 4217; the customer's currency where it has one. |
| `invoice_date` | body | a string | yes | An ISO 8601 date or timestamp in the customer's zone, at most a year ahead. |
| `line_items` | body | a list, each an object with `name` (a string), `quantity` (a number), `start_date` (a string), `end_date` (a string), `item_id` (a string), `model_type` (`unit`), `unit_config` (an object with `unit_amount` (a string)) | yes | At least one line: each its name, quantity, service dates, Orb item id and unit price (unit_amount, a decimal string). |
| `memo` | body | a string | no |  |
| `will_auto_issue` | body | `false` | yes | Always false: the invoice stays a draft. |

Give every argument of at least one set: `customer_id`; or `external_customer_id`.

Returns an object with `id` (a string), `invoice_number?` (a string), `status?` (a string), `customer?` (an object with `id?` (a string), `external_customer_id?` (a string)), `currency?` (a string), `total?` (a string), `due_date?` (a string), `created_at?` (a string).

### `subscriptions.list`

`GET /subscriptions` · [docs](https://docs.withorb.com/api-reference/subscription/list-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `external_customer_id` | query | a string | no |  |
| `status` | query | a string, one of `active`, `ended`, `upcoming` | no |  |
| `limit` | query | an integer | no | 20 by default, 100 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `customer?` (an object with `id?` (a string), `external_customer_id?` (a string)), `plan?` (an object with `id?` (a string), `name?` (a string)), `start_date?` (a string), `end_date?` (a string), `created_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://docs.withorb.com/api-reference/subscription/fetch-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (a string), `customer?` (an object with `id?` (a string), `external_customer_id?` (a string)), `plan?` (an object with `id?` (a string), `name?` (a string)), `start_date?` (a string), `end_date?` (a string), `created_at?` (a string), or null when it is not found.

### `plans.list`

`GET /plans` · [docs](https://docs.withorb.com/api-reference/plan/list-plans)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `active`, `archived`, `draft` | no |  |
| `limit` | query | an integer | no | 20 by default, 100 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `external_plan_id?` (a string), `status?` (a string), `currency?` (a string), `description?` (a string), `created_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `v1:{timestamp}:{body}`, hex, in the `x-orb-signature` header, any of its `v1` pieces.
The timestamp, in the `x-orb-timestamp` header, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/orb` once `webhooks: { secrets: { orb: secret } }` holds the secret.
