# ChartMogul

Generated from [`src/catalogue/chartmogul.ts`](../../src/catalogue/chartmogul.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `chartmogul`, imported from `0-integrations/catalogue/chartmogul`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dev.chartmogul.com/docs/authentication
- Base URL: `https://api.chartmogul.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Settings, Your Account, API Keys. A read-only key cannot create or update customers. |

```ts
import { chartmogul } from '0-integrations/catalogue/chartmogul';

// In integrations({ ... }):
entries: [chartmogul],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/chartmogul.
const api = await app.open(chartmogul, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://dev.chartmogul.com/reference/customers/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Customers with this email address. |
| `external_id` | query | a string | no |  |
| `data_source_uuid` | query | a string | no |  |
| `status` | query | a string | no | A lead status (New_Lead, …) or Active, Past_Due, Cancelled. |
| `per_page` | query | an integer | no | Results a page: 200 at most, and by default. |

Returns an object with `entries` (a list, each an object with `uuid` (a string), `id?` (an integer), `external_id?` (a string), `name?` (a string), `email?` (a string), `company?` (a string), `status?` (a string), `data_source_uuid?` (a string)).

Paged (`cursor`): a walk reads the records at `entries`.

### `customers.get`

`GET /customers/{customer_uuid}` · [docs](https://dev.chartmogul.com/reference/customers/retrieve/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | path | a string | yes | The ChartMogul UUID of the customer (cus_…). |

Returns an object with `uuid` (a string), `id?` (an integer), `external_id?` (a string), `name?` (a string), `email?` (a string), `company?` (a string), `status?` (a string), `data_source_uuid?` (a string), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://dev.chartmogul.com/reference/customers/add/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data_source_uuid` | body | a string | yes | The source the customer is from. |
| `external_id` | body | a string | yes | Your own unique id for the customer. |
| `name` | body | a string | no | Deprecated by ChartMogul in favour of a contact's name. |
| `email` | body | a string | no | Deprecated by ChartMogul in favour of a contact's email. |
| `company` | body | a string | no |  |
| `country` | body | a string | no | ISO 3166 alpha-2, e.g. US. |
| `state` | body | a string | no | The US state as ISO 3166-2, e.g. US-CA. |
| `city` | body | a string | no |  |
| `zip` | body | a string | no |  |

Returns an object with `uuid` (a string), `id?` (an integer), `external_id?` (a string), `name?` (a string), `email?` (a string), `company?` (a string), `status?` (a string), `data_source_uuid?` (a string).

### `invoices.list`

`GET /invoices` · [docs](https://dev.chartmogul.com/reference/invoices/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | query | a string | no |  |
| `data_source_uuid` | query | a string | no |  |
| `external_id` | query | a string | no |  |
| `per_page` | query | an integer | no | Results a page: 200 at most, and by default. |

Returns an object with `invoices` (a list, each an object with `uuid` (a string), `customer_uuid?` (a string), `external_id?` (a string), `date?` (a string), `due_date?` (a string), `currency?` (a string), `status?` (a string), `collection_method?` (a string)).

Paged (`cursor`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{invoice_uuid}` · [docs](https://dev.chartmogul.com/reference/invoices/retrieve/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `customer_uuid?` (a string), `external_id?` (a string), `date?` (a string), `due_date?` (a string), `currency?` (a string), `status?` (a string), `collection_method?` (a string), or null when it is not found.

### `transactions.get`

`GET /transactions/{transaction_uuid}` · [docs](https://dev.chartmogul.com/reference/transactions/retrieve/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_uuid` | path | a string | yes |  |

Returns an object with `uuid` (a string), `external_id?` (a string), `type?` (a string), `date?` (a string), `result?` (a string), `amount_in_cents?` (any JSON value), or null when it is not found.

### `subscriptions.list`

`GET /customers/{customer_uuid}/subscriptions` · [docs](https://dev.chartmogul.com/reference/subscriptions/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_uuid` | path | a string | yes | The ChartMogul UUID of the customer (cus_…). |
| `per_page` | query | an integer | no | Results a page: 200 at most, and by default. |

Returns an object with `entries` (a list, each an object with `uuid` (a string), `id?` (an integer), `external_id?` (a string), `plan?` (a string), `status?` (a string), `mrr?` (a number), `start-date?` (a string), `end-date?` (a string)).

Paged (`cursor`): a walk reads the records at `entries`.

### `plans.list`

`GET /plans` · [docs](https://dev.chartmogul.com/reference/plans/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data_source_uuid` | query | a string | no |  |
| `external_id` | query | a string | no |  |
| `per_page` | query | an integer | no | Results a page: 200 at most, and by default. |

Returns an object with `plans` (a list, each an object with `uuid` (a string), `name?` (a string), `external_id?` (a string), `data_source_uuid?` (a string), `interval_count?` (an integer), `interval_unit?` (a string)).

Paged (`cursor`): a walk reads the records at `plans`.
