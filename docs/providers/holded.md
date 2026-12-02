# Holded

Generated from [`src/catalogue/holded.ts`](../../src/catalogue/holded.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `holded`, imported from `0-integrations/catalogue/holded`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.holded.com/en-us/developers/authentication
- Base URL: `https://api.holded.com/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Settings, then API. Give it account:info.read, contacts:contacts.read and .write, sales:invoices.read, accounting:chart-of-accounts.read, accounting:purchases.read, accounting:taxes.read and inventory:products.read. Every call counts against the plan's monthly quota (500 on Starter): past it, the excess is billed monthly, or a monthly plan moves up a plan automatically (two steps at most). |

```ts
import { holded } from '0-integrations/catalogue/holded';

// In integrations({ ... }):
entries: [holded],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/holded.
const api = await app.open(holded, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://www.holded.com/en-us/developers/api-reference/contact/list-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Exact match. |
| `phone` | query | a string | no |  |
| `code` | query | a string | no | The tax identification number, exact match. |
| `type` | query | a string, one of `client`, `debtor`, `supplier`, `creditor`, `lead` | no |  |
| `limit` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `code?` (a string), `email?` (a string), `type?` (a string), `is_person?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `contacts.get`

`GET /contacts/{contactId}` · [docs](https://www.holded.com/en-us/developers/api-reference/contact/get-a-contact-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `code?` (a string), `email?` (a string), `type?` (a string), `is_person?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

### `contacts.create`

`POST /contacts` · [docs](https://www.holded.com/en-us/developers/api-reference/contact/create-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `code` | body | a string, or null | no | The tax identification number (NIF, CIF). |
| `vat_number` | body | a string, or null | no |  |
| `trade_name` | body | a string, or null | no |  |
| `is_person` | body | a boolean | no |  |
| `email` | body | a string, or null | no | Several may be sent, separated by commas or semicolons. |
| `phone` | body | a string, or null | no |  |
| `mobile` | body | a string, or null | no |  |
| `website` | body | a string, or null | no |  |
| `type` | body | a string, one of `client`, `debtor`, `supplier`, `creditor`, `lead`, or null | no |  |
| `bill_address` | body | an object with `address?` (a string), `city?` (a string), `postal_code?` (a string), `province?` (a string), `country?` (a string), `country_code?` (a string), `info?` (a string), or null | no |  |

Returns an object with `id` (a string).

### `contacts.update`

`PATCH /contacts/{contactId}` · [docs](https://www.holded.com/en-us/developers/api-reference/contact/update-some-fields-of-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `code` | body | a string, or null | no | The tax identification number (NIF, CIF). |
| `vat_number` | body | a string, or null | no |  |
| `trade_name` | body | a string, or null | no |  |
| `is_person` | body | a boolean | no |  |
| `email` | body | a string, or null | no | Several may be sent, separated by commas or semicolons. |
| `phone` | body | a string, or null | no |  |
| `mobile` | body | a string, or null | no |  |
| `website` | body | a string, or null | no |  |
| `type` | body | a string, one of `client`, `debtor`, `supplier`, `creditor`, `lead`, or null | no |  |
| `bill_address` | body | an object with `address?` (a string), `city?` (a string), `postal_code?` (a string), `province?` (a string), `country?` (a string), `country_code?` (a string), `info?` (a string), or null | no |  |

Returns an object with `status` (an integer).

### `invoices.list`

`GET /invoices` · [docs](https://www.holded.com/en-us/developers/api-reference/invoices/list-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | query | a string | no |  |
| `status` | query | a string, one of `pending`, `completed`, `partial`, `cancelled`, `failed`, `overdue`, `outstanding` | no | A payment status. |
| `start_date` | query | a string | no | Issued on or after this date (ISO 8601). |
| `end_date` | query | a string | no | Issued on or before this date (ISO 8601). |
| `approval_status` | query | a string, one of `draft`, `approved` | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `items` (a list, each an object with `id` (a string), `document_number?` (a string), `contact_id?` (a string), `contact_name?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a string), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `invoices.get`

`GET /invoices/{invoiceId}` · [docs](https://www.holded.com/en-us/developers/api-reference/invoices/get-an-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | a string | yes |  |

Returns an object with `id` (a string), `document_number?` (a string), `contact_id?` (a string), `contact_name?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a string), `status?` (a string).

### `accounts.list`

`GET /accounting-accounts` · [docs](https://www.holded.com/en-us/developers/api-reference/accounting/list-chart-of-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `archived` | query | a boolean | no |  |
| `include_empty` | query | a boolean | no |  |
| `text` | query | a string | no | Part of an account's name or number. |

Returns an object with `items` (a list, each an object with `id` (a string), `number?` (an integer), `name?` (a string), `group?` (a string), `archived?` (a boolean)).

### `purchases.list`

`GET /purchases` · [docs](https://www.holded.com/en-us/developers/api-reference/purchases/list-purchases)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | query | a string | no |  |
| `status` | query | a string, one of `pending`, `completed`, `partial`, `cancelled`, `failed`, `overdue`, `outstanding` | no | A payment status. |
| `start_date` | query | a string | no | Issued on or after this date (ISO 8601). |
| `end_date` | query | a string | no | Issued on or before this date (ISO 8601). |
| `approval_status` | query | a string, one of `draft`, `approved` | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `items` (a list, each an object with `id` (a string), `document_number?` (a string), `contact_id?` (a string), `contact_name?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a string), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `purchases.get`

`GET /purchases/{purchaseId}` · [docs](https://www.holded.com/en-us/developers/api-reference/purchases/get-a-purchase)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `purchaseId` | path | a string | yes |  |

Returns an object with `id` (a string), `document_number?` (a string), `contact_id?` (a string), `contact_name?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a string), `status?` (a string).

### `products.list`

`GET /products` · [docs](https://www.holded.com/en-us/developers/api-reference/products/list-all-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `sku?` (a string), `price?` (a string), `kind?` (a string), `archived?` (a boolean)).

Paged (`cursor`): a walk reads the records at `items`.

### `taxes.list`

`GET /taxes` · [docs](https://www.holded.com/en-us/developers/api-reference/tax/list-all-taxes)

Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `amount?` (a string), `type?` (a string), `key?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-holded-webhook-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/holded` once `webhooks: { secrets: { holded: secret } }` holds the secret.
