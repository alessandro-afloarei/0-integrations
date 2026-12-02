# Sage Accounting

Generated from [`src/catalogue/sage.ts`](../../src/catalogue/sage.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md>
- Id: `sage`, imported from `0-integrations/catalogue/sage`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.accounting.sage.com/v3.1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.sage` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://www.sageone.com/oauth2/auth/central`; the code is exchanged at `https://oauth.accounting.sage.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{business}`: kept at sign-in from the account lookup's answer at `id`.

Before consenting, the person reads: “It asks for Sage's full access, not read-only, so it can also change your business's accounting data, such as releasing a draft sales invoice into an unpaid one.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/sage`.
- Scopes asked: `full_access`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.accounting.sage.com/token`.
- Revoke: RFC 7009 at `https://oauth.accounting.sage.com/revoke`, sending the refresh token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/getcontacts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | a string | no | The contact name, company name or reference. |
| `email` | query | a string | no | A contact person's email address. |
| `contact_type_id` | query | a string | no | CUSTOMER or VENDOR. |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `name?` (a string), `reference?` (a string), `email?` (a string), `contact_types?` (a list, each an object with `id?` (a string)), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/getcontactskey.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes |  |

Returns an object with `id` (a string), `displayed_as?` (a string), `name?` (a string), `reference?` (a string), `email?` (a string), `contact_types?` (a list, each an object with `id?` (a string)), `created_at?` (a string), `updated_at?` (a string).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/contacts/tags/contacts/paths/postcontacts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `name` (a string), `contact_type_ids` (a list, each a string), `reference?` (a string), `tax_number?` (a string), `notes?` (a string), `main_address?` (an object with `address_line_1?` (a string), `address_line_2?` (a string), `city?` (a string), `region?` (a string), `postal_code?` (a string), `country_id?` (a string)), `main_contact_person?` (an object with `name?` (a string), `email?` (a string), `telephone?` (a string), `mobile?` (a string)) | yes | contact\_type\_ids: one of CUSTOMER or VENDOR. |

Returns an object with `id` (a string), `displayed_as?` (a string), `name?` (a string), `reference?` (a string), `email?` (a string), `contact_types?` (a list, each an object with `id?` (a string)), `created_at?` (a string), `updated_at?` (a string).

### `api.salesInvoices.list(…)`

`GET /sales_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/getsalesinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | a string | no | The invoice reference or the contact name. |
| `contact_id` | query | a string | no |  |
| `status_id` | query | a string | no |  |
| `from_date` | query | a string | no |  |
| `to_date` | query | a string | no |  |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `invoice_number?` (a string), `contact?` (an object with `id` (a string), `displayed_as?` (a string)), `date?` (a string), `due_date?` (a string), `status?` (an object with `id?` (a string), `displayed_as?` (a string)), `total_amount?` (a number).

Paged (`page`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales_invoices/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/getsalesinvoiceskey.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes |  |
| `mark_as_sent` | query | `false` | yes | Always false: the read marks nothing as sent. |

Returns an object with `id` (a string), `displayed_as?` (a string), `invoice_number?` (a string), `contact?` (an object with `id` (a string), `displayed_as?` (a string)), `date?` (a string), `due_date?` (a string), `status?` (an object with `id?` (a string), `displayed_as?` (a string)), `total_amount?` (a number).

### `api.salesInvoices.create(…)`

`POST /sales_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/sales-transactions/tags/sales-invoices/paths/postsalesinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sales_invoice` | body | an object with `contact_id` (a string), `date` (a string), `status_id` (`DRAFT`), `due_date?` (a string), `reference?` (a string), `notes?` (a string), `invoice_lines` (a list, each an object with `description` (a string), `ledger_account_id` (a string), `quantity` (a string), `unit_price` (a string), `tax_rate_id` (a string), `tax_amount?` (a string), `discount_amount?` (a string), `product_id?` (a string), `service_id?` (a string)) | yes | Amounts and quantities as decimal strings, as Sage asks; tax\_amount is required unless the tax rate is zero, exempt or no tax. |

Returns an object with `id` (a string), `displayed_as?` (a string), `invoice_number?` (a string), `contact?` (an object with `id` (a string), `displayed_as?` (a string)), `date?` (a string), `due_date?` (a string), `status?` (an object with `id?` (a string), `displayed_as?` (a string)), `total_amount?` (a number).

### `api.ledgerAccounts.list(…)`

`GET /ledger_accounts` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/chart-of-accounts/tags/ledger-accounts/paths/getledgeraccounts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `visible_in` | query | a string, one of `sales`, `banking`, `expenses`, `other_payments`, `other_receipts`, `journals`, `reporting` | no |  |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `name?` (a string), `nominal_code?` (an integer), `ledger_account_type?` (an object with `id` (a string), `displayed_as?` (a string)).

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.list(…)`

`GET /purchase_invoices` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoices.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | a string | no | The invoice reference or the contact name. |
| `contact_id` | query | a string | no |  |
| `status_id` | query | a string | no |  |
| `from_date` | query | a string | no |  |
| `to_date` | query | a string | no |  |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `vendor_reference?` (a string), `contact?` (an object with `id` (a string), `displayed_as?` (a string)), `date?` (a string), `due_date?` (a string), `status?` (an object with `id?` (a string), `displayed_as?` (a string)), `total_amount?` (any JSON value).

Paged (`page`), read with `for await`.

### `api.purchaseInvoices.get(…)`

`GET /purchase_invoices/{key}` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoiceskey.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes |  |

Returns an object with `id` (a string), `displayed_as?` (a string), `vendor_reference?` (a string), `contact?` (an object with `id` (a string), `displayed_as?` (a string)), `date?` (a string), `due_date?` (a string), `status?` (an object with `id?` (a string), `displayed_as?` (a string)), `total_amount?` (any JSON value).

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/products-and-services/tags/products/paths/getproducts.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | query | a string | no | The item code or description. |
| `active` | query | a boolean | no |  |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `item_code?` (a string), `description?` (a string), `active?` (a boolean).

Paged (`page`), read with `for await`.

### `api.taxRates.list(…)`

`GET /tax_rates` · [docs](<https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups/taxes/tags/tax-rates/paths/gettaxrates.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `usage` | query | a string, one of `sales`, `purchase` | no |  |
| `items_per_page` | query | an integer | no | 20 by default, at most 200. |
| `attributes` | query | a string | no | Attributes to answer beside id and displayed\_as, comma-separated, or all. |

Yields each record: an object with `id` (a string), `displayed_as?` (a string), `name?` (a string), `percentage?` (any JSON value), `is_visible?` (a boolean).

Paged (`page`), read with `for await`.
