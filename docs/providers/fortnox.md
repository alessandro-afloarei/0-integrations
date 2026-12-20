# Fortnox

Generated from [`src/catalogue/fortnox.ts`](../../src/catalogue/fortnox.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.fortnox.se/developer/authorization>
- Import: `import { fortnox } from '0-integrations/catalogue/fortnox'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.fortnox.se/3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.fortnox` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://apps.fortnox.se/oauth-v1/auth`; the code is exchanged at `https://apps.fortnox.se/oauth-v1/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Your Fortnox company needs an integration licence, which you order in Fortnox, and the licence of each area it reaches. Every Fortnox permission reads and writes, and the ones it asks cover your company information, customers, invoices, bookkeeping, supplier invoices and articles.”

- Redirect URI: `<baseUrl>/callback/fortnox`.
- Scopes: `companyinformation`, `customer`, `invoice`, `bookkeeping`, `supplierinvoice`, `article`.
- Refresh: `https://apps.fortnox.se/oauth-v1/token`.
- Revoke: RFC 7009 at `https://apps.fortnox.se/oauth-v1/revoke`, sending refresh token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doIndex>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`active`, `inactive`) | no | One resource-specific filter at a time; lastmodified combines with it. |
| `name` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `email` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `organisationnumber` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `lastmodified` | query | `string` | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | `integer` | no | 100 by default, 1 to 500. |

Yields `{ CustomerNumber: string; Name: string; Email?: string; OrganisationNumber?: string; City?: string; ZipCode?: string; Active?: boolean; "@url"?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{CustomerNumber}` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doShow>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `CustomerNumber` | path | `string` | yes |

Returns `{ Customer: { CustomerNumber: string; Name: string; Email?: string; OrganisationNumber?: string; City?: string; ZipCode?: string; Active?: boolean; "@url"?: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doCreate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Customer` | body | `{ Name: string; CustomerNumber?: string; Email?: string; OrganisationNumber?: string; Address1?: string; Address2?: string; ZipCode?: string; City?: string; Country?: string; CountryCode?: string; Phone1?: string; Phone2?: string; VATNumber?: string; Type?: string; YourReference?: string; OurReference?: string }` | yes | CustomerNumber is the next free one when left out. Type is PRIVATE or COMPANY. |

Returns `{ Customer: { CustomerNumber: string; Name: string; Email?: string; OrganisationNumber?: string; City?: string; ZipCode?: string; Active?: boolean; "@url"?: string } }`.

### `api.customers.update(…)`

`PUT /customers/{CustomerNumber}` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doUpdate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `CustomerNumber` | path | `string` | yes |  |
| `Customer` | body | `{ Name?: string; Email?: string; OrganisationNumber?: string; Address1?: string; Address2?: string; ZipCode?: string; City?: string; Country?: string; CountryCode?: string; Phone1?: string; Phone2?: string; VATNumber?: string; Type?: string; YourReference?: string; OurReference?: string }` | yes | Type is PRIVATE or COMPANY. |

Returns `{ Customer: { CustomerNumber: string; Name: string; Email?: string; OrganisationNumber?: string; City?: string; ZipCode?: string; Active?: boolean; "@url"?: string } }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Invoices/operation/InvoiceController_doIndex>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`cancelled`, `fullypaid`, `unpaid`, `unpaidoverdue`, `unbooked`) | no | One resource-specific filter at a time; lastmodified combines with it. |
| `customernumber` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `fromdate` | query | `string` | no |  |
| `todate` | query | `string` | no |  |
| `lastmodified` | query | `string` | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | `integer` | no | 100 by default, 1 to 500. |

Yields `{ DocumentNumber: string; CustomerNumber?: string; CustomerName?: string; InvoiceDate?: string; DueDate?: string; Total?: number; Booked?: boolean; Cancelled?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{DocumentNumber}` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Invoices/operation/InvoiceController_doShow>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `DocumentNumber` | path | `string` | yes |

Returns `{ Invoice: { DocumentNumber: string; CustomerNumber?: string; CustomerName?: string; InvoiceDate?: string; DueDate?: string; Total?: number; Booked?: boolean; Cancelled?: boolean } }` (or `null` on 404).

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Accounts/operation/AccountController_doIndex>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lastmodified` | query | `string` | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | `integer` | no | 100 by default, 1 to 500. |

Yields `{ Number: integer; Description: string; Active?: boolean; VATCode?: string; Year?: integer; "@url"?: string }`.

Paged (`offset`), read with `for await`.

### `api.supplierInvoices.list(…)`

`GET /supplierinvoices` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doIndex>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`cancelled`, `fullypaid`, `unpaid`, `unpaidoverdue`, `unbooked`, `pendingpayment`, `authorizepending`) | no | One resource-specific filter at a time; lastmodified combines with it. |
| `suppliernumber` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `fromdate` | query | `string` | no |  |
| `todate` | query | `string` | no |  |
| `lastmodified` | query | `string` | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | `integer` | no | 100 by default, 1 to 500. |

Yields `{ GivenNumber: string; SupplierNumber: string; SupplierName?: string; InvoiceNumber?: string; InvoiceDate?: string; DueDate?: string; Total?: string; Booked?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.supplierInvoices.get(…)`

`GET /supplierinvoices/{GivenNumber}` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doShow>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `GivenNumber` | path | `string` | yes |

Returns `{ SupplierInvoice: { GivenNumber: string; SupplierNumber: string; SupplierName?: string; InvoiceNumber?: string; InvoiceDate?: string; DueDate?: string; Total?: string; Booked?: boolean } }` (or `null` on 404).

### `api.articles.list(…)`

`GET /articles` · [docs](<https://apps.fortnox.se/apidocs#tag/fortnox_Articles/operation/ArticleController_doIndex>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`active`, `inactive`) | no | One resource-specific filter at a time; lastmodified combines with it. |
| `description` | query | `string` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `lastmodified` | query | `string` | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | `integer` | no | 100 by default, 1 to 500. |

Yields `{ ArticleNumber: string; Description: string; SalesPrice?: string; Unit?: string; Active?: boolean; Type?: string; "@url"?: string }`.

Paged (`offset`), read with `for await`.
