# Pennylane

Generated from [`src/catalogue/pennylane.ts`](../../src/catalogue/pennylane.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://pennylane.readme.io/docs/oauth-20-walkthrough>
- Import: `import { pennylane } from '0-integrations/catalogue/pennylane'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.pennylane.com/api/external/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.pennylane` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.pennylane.com/oauth/authorize`; the code is exchanged at `https://app.pennylane.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/pennylane`.
- Scopes: `customers:all`, `customer_invoices:all`, `supplier_invoices:readonly`, `ledger_accounts:readonly`, `products:readonly`.
- Refresh: `https://app.pennylane.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.pennylane.com/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(pennylane, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Company API token | the user, secret | For your own company: a Company API token from Settings, Connectivity, Developers (Essential plan or higher), with read and write permissions. An integration partner's app connects with OAuth 2, as Pennylane asks. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://pennylane.readme.io/reference/getcustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page, 20 by default. |

Yields `{ id: integer; name: string; customer_type?: string; emails?: string[]; phone?: string; billing_address?: { address?: string; postal_code?: string; city?: string; country_alpha2?: string }; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://pennylane.readme.io/reference/getcustomer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; name: string; customer_type?: string; emails?: string[]; phone?: string; billing_address?: { address?: string; postal_code?: string; city?: string; country_alpha2?: string }; created_at: string; updated_at: string }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://pennylane.readme.io/reference/postcustomer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_type` | body | `string` (`company`, `individual`) | yes |  |
| `name` | body | `string` | no | Required for a company customer; a company customer only. |
| `first_name` | body | `string` | no | Required for an individual customer; an individual only. |
| `last_name` | body | `string` | no | Required for an individual customer; an individual only. |
| `billing_address` | body | `{ address: string; postal_code: string; city: string; country_alpha2: string }` | yes |  |
| `emails` | body | `string[]` | no |  |
| `phone` | body | `string` | no |  |
| `recipient` | body | `string` | no | The name of the person to whom the invoice is addressed. |
| `delivery_address` | body | `{ address: string; postal_code: string; city: string; country_alpha2: string }` | no |  |
| `reference` | body | `string` | no |  |
| `notes` | body | `string` | no |  |
| `vat_number` | body | `string` | no | A company customer only. |
| `reg_no` | body | `string` | no | A company customer only. |

Returns `{ id: integer; name: string; customer_type?: string; emails?: string[]; phone?: string; billing_address?: { address?: string; postal_code?: string; city?: string; country_alpha2?: string }; created_at: string; updated_at: string }`.

### `api.customers.update(…)`

`PUT /customers/{id}` · [docs](<https://pennylane.readme.io/reference/putcustomer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `name` | body | `string` | no | Required for a company customer; a company customer only. |
| `first_name` | body | `string` | no | Required for an individual customer; an individual only. |
| `last_name` | body | `string` | no | Required for an individual customer; an individual only. |
| `billing_address` | body | `{ address: string; postal_code: string; city: string; country_alpha2: string }` | no |  |
| `emails` | body | `string[]` | no |  |
| `phone` | body | `string` | no |  |
| `recipient` | body | `string` | no | The name of the person to whom the invoice is addressed. |
| `delivery_address` | body | `{ address: string; postal_code: string; city: string; country_alpha2: string }` | no |  |
| `reference` | body | `string` | no |  |
| `notes` | body | `string` | no |  |
| `vat_number` | body | `string` | no | A company customer only. |
| `reg_no` | body | `string` | no | A company customer only. |

Returns `{ id: integer; name: string; customer_type?: string; emails?: string[]; phone?: string; billing_address?: { address?: string; postal_code?: string; city?: string; country_alpha2?: string }; created_at: string; updated_at: string }`.

### `api.invoices.list(…)`

`GET /customer_invoices` · [docs](<https://pennylane.readme.io/reference/getcustomerinvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page, 20 by default. |

Yields `{ id: integer; invoice_number: string; currency: string; amount: string; status: string; draft: boolean; date?: string; customer?: { id?: integer } }`.

Paged (`cursor`), read with `for await`.

### `api.invoices.get(…)`

`GET /customer_invoices/{id}` · [docs](<https://pennylane.readme.io/reference/getcustomerinvoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; invoice_number: string; currency: string; amount: string; status: string; draft: boolean; date?: string; customer?: { id?: integer } }` (or `null` on 404).

### `api.invoices.create(…)`

`POST /customer_invoices` · [docs](<https://pennylane.readme.io/reference/postcustomerinvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `draft` | body | `true` | yes |  |
| `customer_id` | body | `integer` | yes |  |
| `date` | body | `string` | yes | Invoice date (ISO 8601). |
| `deadline` | body | `string` | yes | Invoice payment deadline (ISO 8601). |
| `invoice_lines` | body | `{ quantity: number; product_id?: integer; label?: string; raw_currency_unit_price?: string; unit?: string; vat_rate?: string; description?: string }[]` | yes | Each line takes product\_id, or label, raw\_currency\_unit\_price, unit and vat\_rate. |
| `currency` | body | `string` | no |  |
| `pdf_invoice_subject` | body | `string` | no | Invoice title. |
| `label` | body | `string` | no |  |

Returns `{ id: integer; invoice_number: string; currency: string; amount: string; status: string; draft: boolean; date?: string; customer?: { id?: integer } }`.

### `api.accounts.list(…)`

`GET /ledger_accounts` · [docs](<https://pennylane.readme.io/reference/getledgeraccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page, 20 by default. |

Yields `{ id: integer; number: string; label: string; type?: string; enabled?: boolean; vat_rate?: string; country_alpha2?: string }`.

Paged (`cursor`), read with `for await`.

### `api.bills.list(…)`

`GET /supplier_invoices` · [docs](<https://pennylane.readme.io/reference/getsupplierinvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page, 20 by default. |

Yields `{ id: integer; invoice_number: string; currency: string; amount: string; date?: string; deadline?: string; payment_status?: string; supplier?: { id?: integer } }`.

Paged (`cursor`), read with `for await`.

### `api.bills.get(…)`

`GET /supplier_invoices/{id}` · [docs](<https://pennylane.readme.io/reference/getsupplierinvoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; invoice_number: string; currency: string; amount: string; date?: string; deadline?: string; payment_status?: string; supplier?: { id?: integer } }` (or `null` on 404).

### `api.items.list(…)`

`GET /products` · [docs](<https://pennylane.readme.io/reference/getproducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page, 20 by default. |

Yields `{ id: integer; label: string; description?: string; price_before_tax?: string; price?: string; vat_rate?: string; unit?: string; currency?: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-pennylane-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/pennylane`.
