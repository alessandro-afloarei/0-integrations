# Zoho Books

Generated from [`src/catalogue/zohobooks.ts`](../../src/catalogue/zohobooks.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zohobooks`, imported from `0-integrations/catalogue/zohobooks`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.zoho.com/books/api/v3/oauth/
- Base URL: `https://{apiDomain}/books/v3`

## Sign-in

### OAuth 2

The person consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the person | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu`, `accounts.zoho.in`, `accounts.zoho.com.au`, `accounts.zoho.jp`, `accounts.zohocloud.ca`, `accounts.zoho.sa` | The Zoho Accounts host of your data centre, by the domain you reach Zoho Books on: United States (.com) accounts.zoho.com, Europe (.eu) accounts.zoho.eu, India (.in) accounts.zoho.in, Australia (.com.au) accounts.zoho.com.au, Japan (.jp) accounts.zoho.jp, Canada (.ca) accounts.zohocloud.ca, Saudi Arabia (.sa) accounts.zoho.sa. |

Before consenting, the person reads: “Its contact permission also lets it email and text your contacts, invite them to your client portal, add bank accounts and cards to them to collect their payments automatically, turn their automated payment reminders on or off, mark them inactive and merge them; its settings permission also reads your users, expense categories and currencies.”

- Scopes asked: `ZohoBooks.contacts.READ`, `ZohoBooks.settings.READ`, `ZohoBooks.contacts.CREATE`, `ZohoBooks.invoices.READ`, `ZohoBooks.accountants.READ`, `ZohoBooks.bills.READ`.
- Refresh: a grant with a refresh token is refreshed at `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

```ts
import { zohobooks } from '0-integrations/catalogue/zohobooks';

// In integrations({ ... }):
entries: [zohobooks],
oauth: { zohobooks: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/zohobooks; the person starts with a form posted to https://app.example.com/api/integrations/connect/zohobooks.
const api = await app.open(zohobooks, connectionId, owner);
const answer = await api?.contacts.list({ organization_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://www.zoho.com/books/api/v3/contacts/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `contact_type` | query | a string, one of `customer`, `vendor` | no |  |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `contacts` (a list, each an object with `contact_id` (any JSON value), `contact_name?` (a string), `company_name?` (a string), `contact_type?` (a string), `status?` (a string), `email?` (a string), `last_modified_time?` (a string)).

Paged (`page`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{contact_id}` · [docs](https://www.zoho.com/books/api/v3/contacts/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a string | yes |  |
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |

Returns an object with `contact` (an object with `contact_id` (any JSON value), `contact_name?` (a string), `company_name?` (a string), `contact_type?` (a string), `status?` (a string), `email?` (a string), `last_modified_time?` (a string)).

### `contacts.create`

`POST /contacts` · [docs](https://www.zoho.com/books/api/v3/contacts/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `contact_name` | body | a string | yes |  |
| `company_name` | body | a string | no |  |
| `contact_type` | body | a string, one of `customer`, `vendor` | no |  |
| `website` | body | a string | no |  |
| `billing_address` | body | an object with `attention?` (a string), `address?` (a string), `street2?` (a string), `city?` (a string), `state?` (a string), `zip?` (a string), `country?` (a string), `phone?` (a string) | no |  |
| `shipping_address` | body | an object with `attention?` (a string), `address?` (a string), `street2?` (a string), `city?` (a string), `state?` (a string), `zip?` (a string), `country?` (a string), `phone?` (a string) | no |  |
| `notes` | body | a string | no |  |

Returns an object with `contact` (an object with `contact_id` (any JSON value), `contact_name?` (a string), `company_name?` (a string), `contact_type?` (a string), `status?` (a string), `email?` (a string), `last_modified_time?` (a string)).

### `invoices.list`

`GET /invoices` · [docs](https://www.zoho.com/books/api/v3/invoices/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `customer_id` | query | a string | no |  |
| `status` | query | a string, one of `sent`, `draft`, `overdue`, `paid`, `void`, `unpaid`, `partially_paid`, `viewed` | no |  |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `invoices` (a list, each an object with `invoice_id` (any JSON value), `invoice_number?` (a string), `customer_id?` (any JSON value), `customer_name?` (a string), `status?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a number)).

Paged (`page`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{invoice_id}` · [docs](https://www.zoho.com/books/api/v3/invoices/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes |  |
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |

Returns an object with `invoice` (an object with `invoice_id` (any JSON value), `invoice_number?` (a string), `customer_id?` (any JSON value), `customer_name?` (a string), `status?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a number)).

### `accounts.list`

`GET /chartofaccounts` · [docs](https://www.zoho.com/books/api/v3/chart-of-accounts/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `chartofaccounts` (a list, each an object with `account_id` (a string), `account_name?` (a string), `account_code?` (a string), `account_type?` (a string), `is_active?` (a boolean), `parent_account_id?` (a string), `last_modified_time?` (a string)).

Paged (`page`): a walk reads the records at `chartofaccounts`.

### `bills.list`

`GET /bills` · [docs](https://www.zoho.com/books/api/v3/bills/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `vendor_id` | query | a string | no |  |
| `status` | query | a string, one of `paid`, `open`, `overdue`, `void`, `partially_paid` | no |  |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `bills` (a list, each an object with `bill_id` (a string), `bill_number?` (a string), `vendor_id?` (a string), `vendor_name?` (a string), `status?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a number)).

Paged (`page`): a walk reads the records at `bills`.

### `bills.get`

`GET /bills/{bill_id}` · [docs](https://www.zoho.com/books/api/v3/bills/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bill_id` | path | a string | yes |  |
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |

Returns an object with `bill` (an object with `bill_id` (a string), `bill_number?` (a string), `vendor_id?` (a string), `vendor_name?` (a string), `status?` (a string), `date?` (a string), `due_date?` (a string), `total?` (a number)).

### `items.list`

`GET /items` · [docs](https://www.zoho.com/books/api/v3/items/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `items` (a list, each an object with `item_id` (any JSON value), `name?` (a string), `status?` (a string), `description?` (a string), `rate?` (a number), `sku?` (a string), `product_type?` (a string), `tax_id?` (any JSON value)).

Paged (`page`): a walk reads the records at `items`.

### `taxes.list`

`GET /settings/taxes` · [docs](https://www.zoho.com/books/api/v3/taxes/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | query | a string | yes | An `organization_id` from GET /organizations. |
| `per_page` | query | an integer | no | Records per page. |

Returns an object with `taxes` (a list, each an object with `tax_id` (a string), `tax_name?` (a string), `tax_percentage?` (a number), `tax_type?` (a string), `is_default_tax?` (a boolean)).

Paged (`page`): a walk reads the records at `taxes`.
