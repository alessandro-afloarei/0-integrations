# ChargeOver

Generated from [`src/catalogue/chargeover.ts`](../../src/catalogue/chargeover.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.chargeover.com/docs/api-information/authentication/curl/>
- Import: `import { chargeover } from '0-integrations/catalogue/chargeover'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{instance}.chargeover.com/api/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{username}` and password `{password}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `instance` | Instance name | the user | Your ChargeOver instance, the part before .chargeover.com. |
| `username` | API username | the user |  |
| `password` | API password | the user, secret | The password of your REST API credentials. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customer` · [docs](<https://developer.chargeover.com/docs/api/query-for-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | Filters as field:OPERATOR:value, such as superuser\_email:EQUALS:a@b.test. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ customer_id: integer; company?: string; superuser_name?: string; superuser_email?: string; external_key?: string; customer_status_state?: string; write_datetime?: string; mod_datetime?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customer/{customer_id}` · [docs](<https://developer.chargeover.com/docs/api/get-a-specific-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `integer` | yes |

Returns `{ response: { customer_id: integer; company?: string; superuser_name?: string; superuser_email?: string; external_key?: string; customer_status_state?: string; write_datetime?: string; mod_datetime?: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customer` · [docs](<https://developer.chargeover.com/docs/api/create-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company` | body | `string` | yes |  |
| `external_key` | body | `string` | no |  |
| `superuser_name` | body | `string` | no |  |
| `superuser_first_name` | body | `string` | no |  |
| `superuser_last_name` | body | `string` | no |  |
| `superuser_email` | body | `string` | no | Main contact e-mail address. Where the instance has a custom automation on "Customer is created" that sends an email (it can "send a new customer your link to the customer portal"), this create triggers it. |
| `superuser_phone` | body | `string` | no |  |
| `bill_addr1` | body | `string` | no |  |
| `bill_addr2` | body | `string` | no |  |
| `bill_city` | body | `string` | no |  |
| `bill_state` | body | `string` | no |  |
| `bill_postcode` | body | `string` | no |  |
| `bill_country` | body | `string` | no |  |

Returns `{ response: { id: integer } }`.

### `api.invoices.list(…)`

`GET /invoice` · [docs](<https://developer.chargeover.com/docs/api/query-for-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | Filters as field:OPERATOR:value, such as superuser\_email:EQUALS:a@b.test. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ invoice_id: integer; customer_id?: integer; package_id?: integer; date?: string; due_date?: string; total?: number; balance?: number; invoice_status_state?: string }`.

Paged (`offset`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoice/{invoice_id}` · [docs](<https://developer.chargeover.com/docs/api/get-a-specific-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_id` | path | `integer` | yes |

Returns `{ response: { invoice_id: integer; customer_id?: integer; package_id?: integer; date?: string; due_date?: string; total?: number; balance?: number; invoice_status_state?: string } }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /transaction` · [docs](<https://developer.chargeover.com/docs/api/query-for-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | Filters as field:OPERATOR:value, such as superuser\_email:EQUALS:a@b.test. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ transaction_id: integer; customer_id?: integer; transaction_type?: string; amount?: number; currency_iso4217?: string; transaction_date?: string; transaction_status_state?: string }`.

Paged (`offset`), read with `for await`.

### `api.transactions.get(…)`

`GET /transaction/{transaction_id}` · [docs](<https://developer.chargeover.com/docs/api/get-a-specific-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `integer` | yes |

Returns `{ response: { transaction_id: integer; customer_id?: integer; transaction_type?: string; amount?: number; currency_iso4217?: string; transaction_date?: string; transaction_status_state?: string } }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /package` · [docs](<https://developer.chargeover.com/docs/api/querying-for-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | Filters as field:OPERATOR:value, such as superuser\_email:EQUALS:a@b.test. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ package_id: integer; customer_id?: integer; nickname?: string; package_status_state?: string; currency_iso4217?: string; next_invoice_datetime?: string; start_datetime?: string; write_datetime?: string }`.

Paged (`offset`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /package/{package_id}` · [docs](<https://developer.chargeover.com/docs/api/get-a-specific-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `package_id` | path | `integer` | yes |

Returns `{ response: { package_id: integer; customer_id?: integer; nickname?: string; package_status_state?: string; currency_iso4217?: string; next_invoice_datetime?: string; start_datetime?: string; write_datetime?: string } }`.

### `api.items.list(…)`

`GET /item` · [docs](<https://developer.chargeover.com/docs/api/querying-for-items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | Filters as field:OPERATOR:value, such as superuser\_email:EQUALS:a@b.test. |
| `limit` | query | `integer` | no | 10 by default, at most 500. |

Yields `{ item_id: integer; name?: string; item_type?: string; description?: string; accounting_sku?: string; write_datetime?: string; mod_datetime?: string }`.

Paged (`offset`), read with `for await`.

## Webhook

Header `x-chargeover-key` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/chargeover`.
