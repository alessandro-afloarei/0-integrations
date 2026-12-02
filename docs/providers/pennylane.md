# Pennylane

Generated from [`src/catalogue/pennylane.ts`](../../src/catalogue/pennylane.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `pennylane`, imported from `0-integrations/catalogue/pennylane`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://pennylane.readme.io/docs/oauth-20-walkthrough
- Base URL: `https://app.pennylane.com/api/external/v2`

## Sign-in

### OAuth 2

The person consents at `https://app.pennylane.com/oauth/authorize`; the code is exchanged at `https://app.pennylane.com/oauth/token`.

- Scopes asked: `customers:all`, `customer_invoices:all`, `supplier_invoices:readonly`, `ledger_accounts:readonly`, `products:readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://app.pennylane.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.pennylane.com/oauth/revoke`, the refresh and access token.

```ts
import { pennylane } from '0-integrations/catalogue/pennylane';

// In integrations({ ... }):
entries: [pennylane],
oauth: { pennylane: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/pennylane; the person starts with a form posted to https://app.example.com/api/integrations/connect/pennylane.
const api = await app.open(pennylane, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Company API token | the person, secret |  |  | For your own company: a Company API token from Settings, Connectivity, Developers (Essential plan or higher), with read and write permissions. An integration partner's app connects with OAuth 2, as Pennylane asks. |

```ts
import { pennylane } from '0-integrations/catalogue/pennylane';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(pennylane, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/pennylane.
const api = await app.open(pennylane, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://pennylane.readme.io/reference/getcustomers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (an integer), `name` (a string), `customer_type?` (a string), `emails?` (a list, each a string), `phone?` (a string), `billing_address?` (an object with `address?` (a string), `postal_code?` (a string), `city?` (a string), `country_alpha2?` (a string)), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `customers.get`

`GET /customers/{id}` · [docs](https://pennylane.readme.io/reference/getcustomer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name` (a string), `customer_type?` (a string), `emails?` (a list, each a string), `phone?` (a string), `billing_address?` (an object with `address?` (a string), `postal_code?` (a string), `city?` (a string), `country_alpha2?` (a string)), `created_at` (a string), `updated_at` (a string), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://pennylane.readme.io/reference/postcustomer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_type` | body | a string, one of `company`, `individual` | yes |  |
| `name` | body | a string | no | Required for a company customer; a company customer only. |
| `first_name` | body | a string | no | Required for an individual customer; an individual only. |
| `last_name` | body | a string | no | Required for an individual customer; an individual only. |
| `billing_address` | body | an object with `address` (a string), `postal_code` (a string), `city` (a string), `country_alpha2` (a string) | yes |  |
| `emails` | body | a list, each a string | no |  |
| `phone` | body | a string | no |  |
| `recipient` | body | a string | no | The name of the person to whom the invoice is addressed. |
| `delivery_address` | body | an object with `address` (a string), `postal_code` (a string), `city` (a string), `country_alpha2` (a string) | no |  |
| `reference` | body | a string | no |  |
| `notes` | body | a string | no |  |
| `vat_number` | body | a string | no | A company customer only. |
| `reg_no` | body | a string | no | A company customer only. |

Returns an object with `id` (an integer), `name` (a string), `customer_type?` (a string), `emails?` (a list, each a string), `phone?` (a string), `billing_address?` (an object with `address?` (a string), `postal_code?` (a string), `city?` (a string), `country_alpha2?` (a string)), `created_at` (a string), `updated_at` (a string).

### `customers.update`

`PUT /customers/{id}` · [docs](https://pennylane.readme.io/reference/putcustomer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `name` | body | a string | no | Required for a company customer; a company customer only. |
| `first_name` | body | a string | no | Required for an individual customer; an individual only. |
| `last_name` | body | a string | no | Required for an individual customer; an individual only. |
| `billing_address` | body | an object with `address` (a string), `postal_code` (a string), `city` (a string), `country_alpha2` (a string) | no |  |
| `emails` | body | a list, each a string | no |  |
| `phone` | body | a string | no |  |
| `recipient` | body | a string | no | The name of the person to whom the invoice is addressed. |
| `delivery_address` | body | an object with `address` (a string), `postal_code` (a string), `city` (a string), `country_alpha2` (a string) | no |  |
| `reference` | body | a string | no |  |
| `notes` | body | a string | no |  |
| `vat_number` | body | a string | no | A company customer only. |
| `reg_no` | body | a string | no | A company customer only. |

Returns an object with `id` (an integer), `name` (a string), `customer_type?` (a string), `emails?` (a list, each a string), `phone?` (a string), `billing_address?` (an object with `address?` (a string), `postal_code?` (a string), `city?` (a string), `country_alpha2?` (a string)), `created_at` (a string), `updated_at` (a string).

### `invoices.list`

`GET /customer_invoices` · [docs](https://pennylane.readme.io/reference/getcustomerinvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (an integer), `invoice_number` (a string), `currency` (a string), `amount` (a string), `status` (a string), `draft` (a boolean), `date?` (a string), `customer?` (an object with `id?` (an integer))).

Paged (`cursor`): a walk reads the records at `items`.

### `invoices.get`

`GET /customer_invoices/{id}` · [docs](https://pennylane.readme.io/reference/getcustomerinvoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `invoice_number` (a string), `currency` (a string), `amount` (a string), `status` (a string), `draft` (a boolean), `date?` (a string), `customer?` (an object with `id?` (an integer)), or null when it is not found.

### `invoices.create`

`POST /customer_invoices` · [docs](https://pennylane.readme.io/reference/postcustomerinvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `draft` | body | `true` | yes |  |
| `customer_id` | body | an integer | yes |  |
| `date` | body | a string | yes | Invoice date (ISO 8601). |
| `deadline` | body | a string | yes | Invoice payment deadline (ISO 8601). |
| `invoice_lines` | body | a list, each an object with `quantity` (a number), `product_id?` (an integer), `label?` (a string), `raw_currency_unit_price?` (a string), `unit?` (a string), `vat_rate?` (a string), `description?` (a string) | yes | Each line takes product_id, or label, raw_currency_unit_price, unit and vat_rate. |
| `currency` | body | a string | no |  |
| `pdf_invoice_subject` | body | a string | no | Invoice title. |
| `label` | body | a string | no |  |

Returns an object with `id` (an integer), `invoice_number` (a string), `currency` (a string), `amount` (a string), `status` (a string), `draft` (a boolean), `date?` (a string), `customer?` (an object with `id?` (an integer)).

### `accounts.list`

`GET /ledger_accounts` · [docs](https://pennylane.readme.io/reference/getledgeraccounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (an integer), `number` (a string), `label` (a string), `type?` (a string), `enabled?` (a boolean), `vat_rate?` (a string), `country_alpha2?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `bills.list`

`GET /supplier_invoices` · [docs](https://pennylane.readme.io/reference/getsupplierinvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (an integer), `invoice_number` (a string), `currency` (a string), `amount` (a string), `date?` (a string), `deadline?` (a string), `payment_status?` (a string), `supplier?` (an object with `id?` (an integer))).

Paged (`cursor`): a walk reads the records at `items`.

### `bills.get`

`GET /supplier_invoices/{id}` · [docs](https://pennylane.readme.io/reference/getsupplierinvoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `invoice_number` (a string), `currency` (a string), `amount` (a string), `date?` (a string), `deadline?` (a string), `payment_status?` (a string), `supplier?` (an object with `id?` (an integer)), or null when it is not found.

### `items.list`

`GET /products` · [docs](https://pennylane.readme.io/reference/getproducts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Records per page, 20 by default. |

Returns an object with `items` (a list, each an object with `id` (an integer), `label` (a string), `description?` (a string), `price_before_tax?` (a string), `price?` (a string), `vat_rate?` (a string), `unit?` (a string), `currency?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-pennylane-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/pennylane` once `webhooks: { secrets: { pennylane: secret } }` holds the secret.
