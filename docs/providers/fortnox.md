# Fortnox

Generated from [`src/catalogue/fortnox.ts`](../../src/catalogue/fortnox.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `fortnox`, imported from `0-integrations/catalogue/fortnox`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.fortnox.se/developer/authorization
- Base URL: `https://api.fortnox.se/3`

## Sign-in

### OAuth 2

The person consents at `https://apps.fortnox.se/oauth-v1/auth`; the code is exchanged at `https://apps.fortnox.se/oauth-v1/token`.

Before consenting, the person reads: “Your Fortnox company needs an integration licence, which you order in Fortnox, and the licence of each area it reaches. Every Fortnox permission reads and writes, and the ones it asks cover your company information, customers, invoices, bookkeeping, supplier invoices and articles.”

- Scopes asked: `companyinformation`, `customer`, `invoice`, `bookkeeping`, `supplierinvoice`, `article`.
- Refresh: a grant with a refresh token is refreshed at `https://apps.fortnox.se/oauth-v1/token`.
- Revoke: RFC 7009 at `https://apps.fortnox.se/oauth-v1/revoke`, the refresh token.

```ts
import { fortnox } from '0-integrations/catalogue/fortnox';

// In integrations({ ... }):
entries: [fortnox],
oauth: { fortnox: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/fortnox; the person starts with a form posted to https://app.example.com/api/integrations/connect/fortnox.
const api = await app.open(fortnox, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doIndex)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `active`, `inactive` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `name` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `email` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `organisationnumber` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `lastmodified` | query | a string | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | an integer | no | 100 by default, 1 to 500. |

Returns an object with `Customers` (a list, each an object with `CustomerNumber` (a string), `Name` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `City?` (a string), `ZipCode?` (a string), `Active?` (a boolean), `@url?` (a string)).

Paged (`offset`): a walk reads the records at `Customers`.

### `customers.get`

`GET /customers/{CustomerNumber}` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doShow)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `CustomerNumber` | path | a string | yes |  |

Returns an object with `Customer` (an object with `CustomerNumber` (a string), `Name` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `City?` (a string), `ZipCode?` (a string), `Active?` (a boolean), `@url?` (a string)), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doCreate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Customer` | body | an object with `Name` (a string), `CustomerNumber?` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `Address1?` (a string), `Address2?` (a string), `ZipCode?` (a string), `City?` (a string), `Country?` (a string), `CountryCode?` (a string), `Phone1?` (a string), `Phone2?` (a string), `VATNumber?` (a string), `Type?` (a string), `YourReference?` (a string), `OurReference?` (a string) | yes | CustomerNumber is the next free one when left out. Type is PRIVATE or COMPANY. |

Returns an object with `Customer` (an object with `CustomerNumber` (a string), `Name` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `City?` (a string), `ZipCode?` (a string), `Active?` (a boolean), `@url?` (a string)).

### `customers.update`

`PUT /customers/{CustomerNumber}` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Customers/operation/CustomerController_doUpdate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `CustomerNumber` | path | a string | yes |  |
| `Customer` | body | an object with `Name?` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `Address1?` (a string), `Address2?` (a string), `ZipCode?` (a string), `City?` (a string), `Country?` (a string), `CountryCode?` (a string), `Phone1?` (a string), `Phone2?` (a string), `VATNumber?` (a string), `Type?` (a string), `YourReference?` (a string), `OurReference?` (a string) | yes | Type is PRIVATE or COMPANY. |

Returns an object with `Customer` (an object with `CustomerNumber` (a string), `Name` (a string), `Email?` (a string), `OrganisationNumber?` (a string), `City?` (a string), `ZipCode?` (a string), `Active?` (a boolean), `@url?` (a string)).

### `invoices.list`

`GET /invoices` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Invoices/operation/InvoiceController_doIndex)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `cancelled`, `fullypaid`, `unpaid`, `unpaidoverdue`, `unbooked` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `customernumber` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `fromdate` | query | a string | no |  |
| `todate` | query | a string | no |  |
| `lastmodified` | query | a string | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | an integer | no | 100 by default, 1 to 500. |

Returns an object with `Invoices` (a list, each an object with `DocumentNumber` (a string), `CustomerNumber?` (a string), `CustomerName?` (a string), `InvoiceDate?` (a string), `DueDate?` (a string), `Total?` (a number), `Booked?` (a boolean), `Cancelled?` (a boolean)).

Paged (`offset`): a walk reads the records at `Invoices`.

### `invoices.get`

`GET /invoices/{DocumentNumber}` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Invoices/operation/InvoiceController_doShow)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `DocumentNumber` | path | a string | yes |  |

Returns an object with `Invoice` (an object with `DocumentNumber` (a string), `CustomerNumber?` (a string), `CustomerName?` (a string), `InvoiceDate?` (a string), `DueDate?` (a string), `Total?` (a number), `Booked?` (a boolean), `Cancelled?` (a boolean)), or null when it is not found.

### `accounts.list`

`GET /accounts` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Accounts/operation/AccountController_doIndex)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lastmodified` | query | a string | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | an integer | no | 100 by default, 1 to 500. |

Returns an object with `Accounts` (a list, each an object with `Number` (an integer), `Description` (a string), `Active?` (a boolean), `VATCode?` (a string), `Year?` (an integer), `@url?` (a string)).

Paged (`offset`): a walk reads the records at `Accounts`.

### `supplierInvoices.list`

`GET /supplierinvoices` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doIndex)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `cancelled`, `fullypaid`, `unpaid`, `unpaidoverdue`, `unbooked`, `pendingpayment`, `authorizepending` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `suppliernumber` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `fromdate` | query | a string | no |  |
| `todate` | query | a string | no |  |
| `lastmodified` | query | a string | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | an integer | no | 100 by default, 1 to 500. |

Returns an object with `SupplierInvoices` (a list, each an object with `GivenNumber` (a string), `SupplierNumber` (a string), `SupplierName?` (a string), `InvoiceNumber?` (a string), `InvoiceDate?` (a string), `DueDate?` (a string), `Total?` (a string), `Booked?` (a boolean)).

Paged (`offset`): a walk reads the records at `SupplierInvoices`.

### `supplierInvoices.get`

`GET /supplierinvoices/{GivenNumber}` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doShow)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `GivenNumber` | path | a string | yes |  |

Returns an object with `SupplierInvoice` (an object with `GivenNumber` (a string), `SupplierNumber` (a string), `SupplierName?` (a string), `InvoiceNumber?` (a string), `InvoiceDate?` (a string), `DueDate?` (a string), `Total?` (a string), `Booked?` (a boolean)), or null when it is not found.

### `articles.list`

`GET /articles` · [docs](https://apps.fortnox.se/apidocs#tag/fortnox_Articles/operation/ArticleController_doIndex)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `active`, `inactive` | no | One resource-specific filter at a time; lastmodified combines with it. |
| `description` | query | a string | no | One resource-specific filter at a time; lastmodified combines with it. |
| `lastmodified` | query | a string | no | Records changed since this time, such as 2019-03-10 12:30. |
| `limit` | query | an integer | no | 100 by default, 1 to 500. |

Returns an object with `Articles` (a list, each an object with `ArticleNumber` (a string), `Description` (a string), `SalesPrice?` (a string), `Unit?` (a string), `Active?` (a boolean), `Type?` (a string), `@url?` (a string)).

Paged (`offset`): a walk reads the records at `Articles`.
