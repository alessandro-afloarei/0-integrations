# Invoice Ninja

Generated from [`src/catalogue/invoiceninja.ts`](../../src/catalogue/invoiceninja.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `invoiceninja`, imported from `0-integrations/catalogue/invoiceninja`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api-docs.invoicing.co/
- Base URL: `https://{host}/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Invoice Ninja host | the person | `invoicing.co` |  | invoicing.co, or the host name of your own Invoice Ninja server, without https://, with its port if it is not 443 (ninja.example.com:8443). Invoice Ninja runs at a domain's root, never under a path. A server without HTTPS, or with a certificate that is not publicly trusted, cannot connect. |
| `apiToken` | API token | the person, secret |  |  | Under Settings, Account Management, Integrations, then API tokens. |

```ts
import { invoiceninja } from '0-integrations/catalogue/invoiceninja';

// In integrations({ ... }):
entries: [invoiceninja],

// The person's form posts { secret: { apiToken }, values: { host } } to https://app.example.com/api/integrations/connect/invoiceninja.
const api = await app.open(invoiceninja, connectionId, owner);
const answer = await api?.clients.list();
```

## Operations

A key ending in `?` may be missing or null.

### `clients.list`

`GET /clients` · [docs](https://api-docs.invoicing.co/#tag/clients/operation/getClients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `email` | query | a string | no |  |
| `number` | query | a string | no |  |
| `filter` | query | a string | no | Searches the name, the id number and the contacts' names, emails and phones. |
| `status` | query | a string | no | active, archived or deleted, comma separated. |
| `per_page` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `number?` (a string), `balance?` (a number), `paid_to_date?` (a number), `is_deleted?` (a boolean), `created_at?` (a number), `updated_at?` (a number)).

Paged (`page`): a walk reads the records at `data`.

### `clients.get`

`GET /clients/{id}` · [docs](https://api-docs.invoicing.co/#tag/clients/operation/showClient)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `clients.create`

`POST /clients` · [docs](https://api-docs.invoicing.co/#tag/clients/operation/storeClient)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | a list, each an object with `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string) | yes |  |
| `country_id` | body | an integer | no | The country's ISO 3166 number, such as 826. |
| `country_code` | body | a string | no | The ISO 3166 two- or three-letter code, in place of country_id. |
| `name` | body | a string | no |  |
| `website` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `address1` | body | a string | no |  |
| `address2` | body | a string | no |  |
| `city` | body | a string | no |  |
| `state` | body | a string | no |  |
| `postal_code` | body | a string | no |  |
| `vat_number` | body | a string | no |  |
| `id_number` | body | a string | no |  |
| `private_notes` | body | a string | no |  |

Give every argument of at least one set: `country_id`; or `country_code`.

Returns the answer as the provider sends it: the entry declares no shape.

### `invoices.list`

`GET /invoices` · [docs](https://api-docs.invoicing.co/#tag/invoices/operation/getInvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status_id` | query | an integer | no | 1 draft, 2 sent, 3 partial, 4 paid, 5 cancelled, 6 reversed. |
| `client_id` | query | a string | no |  |
| `number` | query | a string | no |  |
| `status` | query | a string | no | active, archived or deleted, comma separated. |
| `per_page` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `client_id?` (a string), `number?` (a string), `status_id?` (a string), `date?` (a string), `due_date?` (a string), `amount?` (a number), `balance?` (a number)).

Paged (`page`): a walk reads the records at `data`.

### `invoices.get`

`GET /invoices/{id}` · [docs](https://api-docs.invoicing.co/#tag/invoices/operation/showInvoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `products.list`

`GET /products` · [docs](https://api-docs.invoicing.co/#tag/products/operation/getProducts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `product_key` | query | a string | no |  |
| `filter` | query | a string | no | A product name. |
| `status` | query | a string | no | active, archived or deleted, comma separated. |
| `per_page` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `product_key?` (a string), `notes?` (a string), `price?` (a number), `cost?` (a number), `quantity?` (a number), `updated_at?` (an integer)).

Paged (`page`): a walk reads the records at `data`.

### `taxRates.list`

`GET /tax_rates` · [docs](https://api-docs.invoicing.co/#tag/tax_rates/operation/getTaxRates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `rate?` (a number), `is_deleted?` (a boolean)).

Paged (`page`): a walk reads the records at `data`.

### `expenses.list`

`GET /expenses` · [docs](https://api-docs.invoicing.co/#tag/expenses/operation/getExpenses)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `vendor_id?` (a string), `client_id?` (a string), `number?` (a string), `amount?` (a number), `date?` (a string), `payment_date?` (a string), `updated_at?` (a number)).

Paged (`page`): a walk reads the records at `data`.

### `expenses.get`

`GET /expenses/{id}` · [docs](https://api-docs.invoicing.co/#tag/expenses/operation/showExpense)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns the answer as the provider sends it: the entry declares no shape.
