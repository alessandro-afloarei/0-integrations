# ChargeOver

Generated from [`src/catalogue/chargeover.ts`](../../src/catalogue/chargeover.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `chargeover`, imported from `0-integrations/catalogue/chargeover`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.chargeover.com/docs/api-information/authentication/curl/
- Base URL: `https://{instance}.chargeover.com/api/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `instance` | Instance name | the person |  |  | Your ChargeOver instance, the part before .chargeover.com. |
| `username` | API username | the person |  |  |  |
| `password` | API password | the person, secret |  |  | The password of your REST API credentials. |

```ts
import { chargeover } from '0-integrations/catalogue/chargeover';

// In integrations({ ... }):
entries: [chargeover],

// The person's form posts { secret: { password }, values: { instance, username } } to https://app.example.com/api/integrations/connect/chargeover.
const api = await app.open(chargeover, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customer` · [docs](https://developer.chargeover.com/docs/api/query-for-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `response` (a list, each an object with `customer_id` (an integer), `company?` (a string), `superuser_name?` (a string), `superuser_email?` (a string), `external_key?` (a string), `customer_status_state?` (a string), `write_datetime?` (a string), `mod_datetime?` (a string)).

Paged (`offset`): a walk reads the records at `response`.

### `customers.get`

`GET /customer/{customer_id}` · [docs](https://developer.chargeover.com/docs/api/get-a-specific-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | an integer | yes |  |

Returns an object with `response` (an object with `customer_id` (an integer), `company?` (a string), `superuser_name?` (a string), `superuser_email?` (a string), `external_key?` (a string), `customer_status_state?` (a string), `write_datetime?` (a string), `mod_datetime?` (a string)), or null when it is not found.

### `customers.create`

`POST /customer` · [docs](https://developer.chargeover.com/docs/api/create-a-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company` | body | a string | yes |  |
| `external_key` | body | a string | no |  |
| `superuser_name` | body | a string | no |  |
| `superuser_first_name` | body | a string | no |  |
| `superuser_last_name` | body | a string | no |  |
| `superuser_email` | body | a string | no | Main contact e-mail address. Where the instance has a custom automation on "Customer is created" that sends an email (it can "send a new customer your link to the customer portal"), this create triggers it. |
| `superuser_phone` | body | a string | no |  |
| `bill_addr1` | body | a string | no |  |
| `bill_addr2` | body | a string | no |  |
| `bill_city` | body | a string | no |  |
| `bill_state` | body | a string | no |  |
| `bill_postcode` | body | a string | no |  |
| `bill_country` | body | a string | no |  |

Returns an object with `response` (an object with `id` (an integer)).

### `invoices.list`

`GET /invoice` · [docs](https://developer.chargeover.com/docs/api/query-for-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `response` (a list, each an object with `invoice_id` (an integer), `customer_id?` (an integer), `package_id?` (an integer), `date?` (a string), `due_date?` (a string), `total?` (a number), `balance?` (a number), `invoice_status_state?` (a string)).

Paged (`offset`): a walk reads the records at `response`.

### `invoices.get`

`GET /invoice/{invoice_id}` · [docs](https://developer.chargeover.com/docs/api/get-a-specific-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | an integer | yes |  |

Returns an object with `response` (an object with `invoice_id` (an integer), `customer_id?` (an integer), `package_id?` (an integer), `date?` (a string), `due_date?` (a string), `total?` (a number), `balance?` (a number), `invoice_status_state?` (a string)), or null when it is not found.

### `transactions.list`

`GET /transaction` · [docs](https://developer.chargeover.com/docs/api/query-for-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `response` (a list, each an object with `transaction_id` (an integer), `customer_id?` (an integer), `transaction_type?` (a string), `amount?` (a number), `currency_iso4217?` (a string), `transaction_date?` (a string), `transaction_status_state?` (a string)).

Paged (`offset`): a walk reads the records at `response`.

### `transactions.get`

`GET /transaction/{transaction_id}` · [docs](https://developer.chargeover.com/docs/api/get-a-specific-transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | an integer | yes |  |

Returns an object with `response` (an object with `transaction_id` (an integer), `customer_id?` (an integer), `transaction_type?` (a string), `amount?` (a number), `currency_iso4217?` (a string), `transaction_date?` (a string), `transaction_status_state?` (a string)), or null when it is not found.

### `subscriptions.list`

`GET /package` · [docs](https://developer.chargeover.com/docs/api/querying-for-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `response` (a list, each an object with `package_id` (an integer), `customer_id?` (an integer), `nickname?` (a string), `package_status_state?` (a string), `currency_iso4217?` (a string), `next_invoice_datetime?` (a string), `start_datetime?` (a string), `write_datetime?` (a string)).

Paged (`offset`): a walk reads the records at `response`.

### `subscriptions.get`

`GET /package/{package_id}` · [docs](https://developer.chargeover.com/docs/api/get-a-specific-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `package_id` | path | an integer | yes |  |

Returns an object with `response` (an object with `package_id` (an integer), `customer_id?` (an integer), `nickname?` (a string), `package_status_state?` (a string), `currency_iso4217?` (a string), `next_invoice_datetime?` (a string), `start_datetime?` (a string), `write_datetime?` (a string)).

### `items.list`

`GET /item` · [docs](https://developer.chargeover.com/docs/api/querying-for-items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test. |
| `limit` | query | an integer | no | 10 by default, at most 500. |

Returns an object with `response` (a list, each an object with `item_id` (an integer), `name?` (a string), `item_type?` (a string), `description?` (a string), `accounting_sku?` (a string), `write_datetime?` (a string), `mod_datetime?` (a string)).

Paged (`offset`): a walk reads the records at `response`.

## Webhook

The `x-chargeover-key` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/chargeover` once `webhooks: { secrets: { chargeover: secret } }` holds the secret.
