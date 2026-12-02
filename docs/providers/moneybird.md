# Moneybird

Generated from [`src/catalogue/moneybird.ts`](../../src/catalogue/moneybird.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.moneybird.com/authentication.md>
- Id: `moneybird`, imported from `0-integrations/catalogue/moneybird`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://moneybird.com/api/v2/{administrationId}`
- The `api` base: `https://moneybird.com/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.moneybird` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://moneybird.com/oauth/authorize`; the code is exchanged at `https://moneybird.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{administrationId}`: kept at sign-in from the account lookup's answer at `0.id`.

Before consenting, the person reads: “Only an owner of the Moneybird administration can authorize it. Its sales invoice permission also lets it send invoices and reminders to your customers, register and delete payments, change, credit, pause and delete invoices, mark them dubious or uncollectible, and cancel subscriptions; its documents permission lets it create, change and delete purchase invoices and register payments for them.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/moneybird`.
- Scopes asked: `sales_invoices`, `documents`, `settings`.
- Refresh: a grant with a refresh token is refreshed at `https://moneybird.com/oauth/token`.
- Revoke: RFC 7009 at `https://moneybird.com/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(moneybird, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own Moneybird account: an app for other people connects with the OAuth 2 sign-in. Tick the sales invoices, documents and settings scopes. |

- `{administrationId}`: kept at sign-in from the account lookup's answer at `0.id`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contacts.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Free text over names, email, phone, customer id and address. |
| `include_archived` | query | a boolean | no |  |
| `per_page` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `attention?` (a string), `address1?` (a string), `address2?` (a string), `zipcode?` (a string), `city?` (a string), `country?` (a string), `phone?` (a string), `email?` (a string), `customer_id?` (a string), `tax_number?` (a string), `chamber_of_commerce?` (a string) | yes |  |

Give every argument of at least one set: `contact.company_name`; or `contact.firstname`; or `contact.lastname`.

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

### `api.contacts.update(…)`

`PATCH /contacts/{id}.json` · [docs](<https://developer.moneybird.com/api/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `contact` | body | an object with `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `attention?` (a string), `address1?` (a string), `address2?` (a string), `zipcode?` (a string), `city?` (a string), `country?` (a string), `phone?` (a string), `email?` (a string), `customer_id?` (a string), `tax_number?` (a string), `chamber_of_commerce?` (a string) | yes |  |

Returns an object with `id` (a string), `company_name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `customer_id?` (a string), `city?` (a string), `updated_at?` (a string).

### `api.salesInvoices.list(…)`

`GET /sales_invoices.json` · [docs](<https://developer.moneybird.com/api/sales_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as state:draft,period:this\_year; with no filter, period:this\_year applies. |
| `per_page` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales_invoices/{id}.json` · [docs](<https://developer.moneybird.com/api/sales_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.salesInvoices.create(…)`

`POST /sales_invoices.json` · [docs](<https://developer.moneybird.com/integration/creating-sales-invoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sales_invoice` | body | an object with `contact_id` (a string), `reference?` (a string), `invoice_date?` (a string), `due_date?` (a string), `currency?` (a string), `details_attributes?` (a list, each an object with `description?` (a string), `price?` (a string), `amount?` (a string), `tax_rate_id?` (a string), `ledger_account_id?` (a string), `product_id?` (a string)) | yes | Prices and amounts as decimal strings ("299.00", "1"). |

Returns an object with `id` (a string), `contact_id?` (a string), `invoice_id?` (a string), `reference?` (a string), `state?` (a string), `invoice_date?` (a string), `due_date?` (a string), `updated_at?` (a string).

### `api.ledgerAccounts.list(…)`

`GET /ledger_accounts.json` · [docs](<https://developer.moneybird.com/api/ledger_accounts>)

Returns a list, each an object with `id` (a string), `name?` (a string), `account_type?` (a string), `account_id?` (a string), `parent_id?` (a string), `active?` (a boolean), `updated_at?` (a string).

### `api.purchaseInvoices.list(…)`

`GET /documents/purchase_invoices.json` · [docs](<https://developer.moneybird.com/api/documents_purchase_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as state:draft,period:this\_year; with no filter, period:this\_year applies. |
| `per_page` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `contact_id?` (a string), `reference?` (a string), `state?` (a string), `date?` (a string), `due_date?` (a string), `total_price_incl_tax?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.get(…)`

`GET /documents/purchase_invoices/{id}.json` · [docs](<https://developer.moneybird.com/api/documents_purchase_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `reference?` (a string), `state?` (a string), `date?` (a string), `due_date?` (a string), `total_price_incl_tax?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.products.list(…)`

`GET /products.json` · [docs](<https://developer.moneybird.com/api/products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Free text over description, title and identifier. |
| `per_page` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `title?` (a string), `description?` (a string), `identifier?` (a string), `price?` (a string), `currency?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.taxRates.list(…)`

`GET /tax_rates.json` · [docs](<https://developer.moneybird.com/api/tax_rates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | Comma-separated key:value terms, such as tax\_rate\_type:sales\_invoice. |
| `per_page` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `percentage?` (any JSON value), `tax_rate_type?` (a string), `active?` (a boolean), `updated_at?` (a string).

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `moneybird-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/moneybird`.
