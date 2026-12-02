# Moneybird

Generated from [`src/catalogue/moneybird.ts`](../../src/catalogue/moneybird.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `moneybird`, imported from `0-integrations/catalogue/moneybird`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.moneybird.com/authentication.md
- Base URL: `https://moneybird.com/api/v2/{administrationId}`

## Sign-in

### OAuth 2

The person consents at `https://moneybird.com/oauth/authorize`; the code is exchanged at `https://moneybird.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own Moneybird account: an app for other people connects with the OAuth 2 sign-in. Tick the sales invoices, documents and settings scopes. |

Before consenting, the person reads: “Only an owner of the Moneybird administration can authorize it. Its sales invoice permission also lets it send invoices and reminders to your customers, register and delete payments, change, credit, pause and delete invoices, mark them dubious or uncollectible, and cancel subscriptions; its documents permission lets it create, change and delete purchase invoices and register payments for them.”

- Scopes asked: `sales_invoices`, `documents`, `settings`.
- Refresh: a grant with a refresh token is refreshed at `https://moneybird.com/oauth/token`.
- Revoke: RFC 7009 at `https://moneybird.com/oauth/revoke`, the refresh and access token.

```ts
import { moneybird } from '0-integrations/catalogue/moneybird';

// In integrations({ ... }):
entries: [moneybird],
oauth: { moneybird: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/moneybird; the person starts with a form posted to https://app.example.com/api/integrations/connect/moneybird.
const api = await app.open(moneybird, connectionId, owner);
const answer = await api?.contacts.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own Moneybird account: an app for other people connects with the OAuth 2 sign-in. Tick the sales invoices, documents and settings scopes. |

```ts
import { moneybird } from '0-integrations/catalogue/moneybird';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(moneybird, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/moneybird.
const api = await app.open(moneybird, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts.json` · [docs](https://developer.moneybird.com/api/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Free text over names, email, phone, customer id and address. |
| `include_archived` | query | a boolean | no |  |
| `per_page` | query | an integer | no | 1 to 100. |

Returns a list, each an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `contacts.get`

`GET /contacts/{id}.json` · [docs](https://developer.moneybird.com/api/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string), or null when it is not found.

### `contacts.create`

`POST /contacts.json` · [docs](https://developer.moneybird.com/api/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `attention?` (a string), `address1?` (a string), `address2?` (a string), `zipcode?` (a string), `city?` (a string), `country?` (a string), `phone?` (a string), `email?` (a string), `customer_id?` (a string), `tax_number?` (a string), `chamber_of_commerce?` (a string) | yes |  |

Give every argument of at least one set: `contact.company_name`; or `contact.firstname`; or `contact.lastname`.

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

### `contacts.update`

`PATCH /contacts/{id}.json` · [docs](https://developer.moneybird.com/api/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `contact` | body | an object with `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `attention?` (a string), `address1?` (a string), `address2?` (a string), `zipcode?` (a string), `city?` (a string), `country?` (a string), `phone?` (a string), `email?` (a string), `customer_id?` (a string), `tax_number?` (a string), `chamber_of_commerce?` (a string) | yes |  |

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

### `salesInvoices.list`

`GET /sales_invoices.json` · [docs](https://developer.moneybird.com/api/sales_invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as state:draft,period:this_year; with no filter, period:this_year applies. |
| `per_page` | query | an integer | no | 1 to 100. |

Returns a list, each an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `salesInvoices.get`

`GET /sales_invoices/{id}.json` · [docs](https://developer.moneybird.com/api/sales_invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string), or null when it is not found.

### `salesInvoices.create`

`POST /sales_invoices.json` · [docs](https://developer.moneybird.com/integration/creating-sales-invoices.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sales_invoice` | body | an object with `contact_id` (a string), `reference?` (a string), `invoice_date?` (a string), `due_date?` (a string), `currency?` (a string), `details_attributes?` (a list, each an object with `description?` (a string), `price?` (a string), `amount?` (a string), `tax_rate_id?` (a string), `ledger_account_id?` (a string), `product_id?` (a string)) | yes | Prices and amounts as decimal strings ("299.00", "1"). |

Returns an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string).

### `ledgerAccounts.list`

`GET /ledger_accounts.json` · [docs](https://developer.moneybird.com/api/ledger_accounts)

Returns a list, each an object with `id` (a string), `name?` (a string), `account_type?` (a string), `account_id?` (a string), `parent_id?` (a string), `active?` (a boolean), `updated_at?` (a string).

### `purchaseInvoices.list`

`GET /documents/purchase_invoices.json` · [docs](https://developer.moneybird.com/api/documents_purchase_invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as state:draft,period:this_year; with no filter, period:this_year applies. |
| `per_page` | query | an integer | no | 1 to 100. |

Returns a list, each an object with `id` (a string), `contact_id?` (a string), `reference?` (a string), `state?` (a string), `date?` (a string), `due_date?` (a string), `total_price_incl_tax?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `purchaseInvoices.get`

`GET /documents/purchase_invoices/{id}.json` · [docs](https://developer.moneybird.com/api/documents_purchase_invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `reference?` (a string), `state?` (a string), `date?` (a string), `due_date?` (a string), `total_price_incl_tax?` (a string), `updated_at?` (a string), or null when it is not found.

### `products.list`

`GET /products.json` · [docs](https://developer.moneybird.com/api/products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Free text over description, title and identifier. |
| `per_page` | query | an integer | no | 1 to 100. |

Returns a list, each an object with `id` (a string), `title?` (a string), `description?` (a string), `identifier?` (a string), `price?` (a string), `currency?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `taxRates.list`

`GET /tax_rates.json` · [docs](https://developer.moneybird.com/api/tax_rates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as tax_rate_type:sales_invoice. |
| `per_page` | query | an integer | no | 1 to 100. |

Returns a list, each an object with `id` (a string), `name?` (a string), `percentage?` (any JSON value), `tax_rate_type?` (a string), `active?` (a boolean), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `moneybird-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/moneybird` once `webhooks: { secrets: { moneybird: secret } }` holds the secret.
