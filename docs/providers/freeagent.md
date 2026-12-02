# FreeAgent

Generated from [`src/catalogue/freeagent.ts`](../../src/catalogue/freeagent.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `freeagent`, imported from `0-integrations/catalogue/freeagent`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dev.freeagent.com/docs/oauth
- Base URL: `https://{apiHost}/v2`

## Sign-in

### OAuth 2

The person consents at `https://{apiHost}/v2/approve_app`; the code is exchanged at `https://{apiHost}/v2/token_endpoint`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.freeagent.com` | `api.freeagent.com`, `api.sandbox.freeagent.com` | Live, or the sandbox for testing. |

Before consenting, the person reads: “It can read and change whatever your FreeAgent user permissions allow.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://{apiHost}/v2/token_endpoint`.
- Revoke: none declared.

```ts
import { freeagent } from '0-integrations/catalogue/freeagent';

// In integrations({ ... }):
entries: [freeagent],
oauth: { freeagent: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/freeagent; the person starts with a form posted to https://app.example.com/api/integrations/connect/freeagent.
const api = await app.open(freeagent, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://dev.freeagent.com/docs/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | a string | no | active (the default), all, clients, suppliers, hidden and others. |
| `sort` | query | a string | no | name (the default), created_at or updated_at; a leading - descends. |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `contacts` (a list, each an object with `url` (a string), `first_name?` (a string), `last_name?` (a string), `organisation_name?` (a string), `email?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{id}` · [docs](https://dev.freeagent.com/docs/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes | The number that ends the record's url. |

Returns an object with `contact` (an object with `url` (a string), `first_name?` (a string), `last_name?` (a string), `organisation_name?` (a string), `email?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `contacts.create`

`POST /contacts` · [docs](https://dev.freeagent.com/docs/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `first_name?` (a string), `last_name?` (a string), `organisation_name?` (a string), `email?` (a string), `billing_email?` (a string), `phone_number?` (a string), `mobile?` (a string), `address1?` (a string), `address2?` (a string), `address3?` (a string), `town?` (a string), `region?` (a string), `postcode?` (a string), `country?` (a string) | yes |  |

Give every argument of at least one set: `contact.organisation_name`; or `contact.first_name` and `contact.last_name`.

Returns an object with `contact` (an object with `url` (a string), `first_name?` (a string), `last_name?` (a string), `organisation_name?` (a string), `email?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `contacts.update`

`PUT /contacts/{id}` · [docs](https://dev.freeagent.com/docs/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes | The number that ends the record's url. |
| `contact` | body | an object with `first_name?` (a string), `last_name?` (a string), `organisation_name?` (a string), `email?` (a string), `billing_email?` (a string), `phone_number?` (a string), `mobile?` (a string), `address1?` (a string), `address2?` (a string), `address3?` (a string), `town?` (a string), `region?` (a string), `postcode?` (a string), `country?` (a string) | yes | Only the fields to update. |

Returns the answer as the provider sends it: the entry declares no shape.

### `invoices.list`

`GET /invoices` · [docs](https://dev.freeagent.com/docs/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | a string | no | all (the default), draft, open, overdue, paid and others. |
| `contact` | query | a string | no | A contact's url: its invoices only. |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `invoices` (a list, each an object with `url` (a string), `contact?` (a string), `reference?` (a string), `status?` (a string), `dated_on?` (a string), `due_on?` (a string), `total_value?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{id}` · [docs](https://dev.freeagent.com/docs/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes | The number that ends the record's url. |

Returns an object with `invoice` (an object with `url` (a string), `contact?` (a string), `reference?` (a string), `status?` (a string), `dated_on?` (a string), `due_on?` (a string), `total_value?` (a string), `updated_at?` (a string)).

### `invoices.create`

`POST /invoices` · [docs](https://dev.freeagent.com/docs/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice` | body | an object with `contact` (a string), `dated_on` (a string), `payment_terms_in_days` (an integer), `reference?` (a string), `due_on?` (a string), `currency?` (a string), `comments?` (a string), `po_reference?` (a string), `send_new_invoice_emails` (`false`), `send_reminder_emails` (`false`), `send_thank_you_emails` (`false`), `invoice_items?` (a list, each an object with `description` (a string), `item_type?` (a string), `quantity?` (a string), `price?` (a string), `sales_tax_rate?` (a string)) | yes | contact is a contact's url; dated_on is YYYY-MM-DD; an item's price is required unless its item_type is time based. |

Returns an object with `invoice` (an object with `url` (a string), `contact?` (a string), `reference?` (a string), `status?` (a string), `dated_on?` (a string), `due_on?` (a string), `total_value?` (a string), `updated_at?` (a string)).

### `categories.list`

`GET /categories` · [docs](https://dev.freeagent.com/docs/categories)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sub_accounts` | query | a boolean | no | true lists sub accounts in place of their top accounts. |

Returns an object with `admin_expenses_categories?` (a list, each an object with `url` (a string), `description?` (a string), `nominal_code?` (a string), `group_description?` (a string)), `cost_of_sales_categories?` (a list, each an object with `url` (a string), `description?` (a string), `nominal_code?` (a string), `group_description?` (a string)), `income_categories?` (a list, each an object with `url` (a string), `description?` (a string), `nominal_code?` (a string), `group_description?` (a string)), `general_categories?` (a list, each an object with `url` (a string), `description?` (a string), `nominal_code?` (a string), `group_description?` (a string)).

### `bills.list`

`GET /bills` · [docs](https://dev.freeagent.com/docs/bills)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view` | query | a string | no | all (the default), open, overdue, paid and others. |
| `contact` | query | a string | no | A contact's url: its bills only. |
| `from_date` | query | a string | no |  |
| `to_date` | query | a string | no |  |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `bills` (a list, each an object with `url` (a string), `contact?` (a string), `reference?` (a string), `status?` (a string), `dated_on?` (a string), `due_on?` (a string), `total_value?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `bills`.

### `bills.get`

`GET /bills/{id}` · [docs](https://dev.freeagent.com/docs/bills)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes | The number that ends the record's url. |

Returns an object with `bill` (an object with `url` (a string), `contact?` (a string), `reference?` (a string), `status?` (a string), `dated_on?` (a string), `due_on?` (a string), `total_value?` (a string), `updated_at?` (a string)).

### `priceListItems.list`

`GET /price_list_items` · [docs](https://dev.freeagent.com/docs/price_list_items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string | no | created_at (the default), code or updated_at; a leading - descends. |
| `per_page` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `price_list_items` (a list, each an object with `url` (a string), `code?` (a string), `description?` (a string), `item_type?` (a string), `price?` (a string), `quantity?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `price_list_items`.
