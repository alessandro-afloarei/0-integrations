# Xero

Generated from [`src/catalogue/xero.ts`](../../src/catalogue/xero.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `xero`, imported from `0-integrations/catalogue/xero`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.xero.com/documentation/guides/oauth2/auth-flow
- Base URL: `https://api.xero.com/api.xro/2.0`

## Sign-in

### OAuth 2

The person consents at `https://login.xero.com/identity/connect/authorize`; the code is exchanged at `https://identity.xero.com/connect/token`.

Before consenting, the person reads: “Its invoice permission also lets it change, delete and void invoices and bills, email sales invoices out of Xero, and manage credit notes, quotes, purchase orders and repeating invoices; its contact permission also manages contact groups.”

- Scopes asked: `offline_access`, `accounting.contacts`, `accounting.invoices`, `accounting.settings.read`.
- Refresh: a grant with a refresh token is refreshed at `https://identity.xero.com/connect/token`.
- Revoke: RFC 7009 at `https://identity.xero.com/connect/revocation`, the refresh token.

```ts
import { xero } from '0-integrations/catalogue/xero';

// In integrations({ ... }):
entries: [xero],
oauth: { xero: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/xero; the person starts with a form posted to https://app.example.com/api/integrations/connect/xero.
const api = await app.open(xero, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /Contacts` · [docs](https://developer.xero.com/documentation/api/accounting/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | a string | no | Searches Name, FirstName, LastName, ContactNumber, CompanyNumber and EmailAddress. |
| `includeArchived` | query | a boolean | no |  |
| `pageSize` | query | an integer | no | 100 by default, at most 1000. |
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `Contacts` (a list, each an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string)).

Paged (`page`): a walk reads the records at `Contacts`.

### `contacts.get`

`GET /Contacts/{ContactID}` · [docs](https://developer.xero.com/documentation/api/accounting/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ContactID` | path | a string | yes |  |

Returns an object with `Contacts` (a list, each an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string)), or null when it is not found.

### `contacts.create`

`PUT /Contacts` · [docs](https://developer.xero.com/documentation/api/accounting/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Name` | body | a string | yes |  |
| `FirstName` | body | a string | no |  |
| `LastName` | body | a string | no |  |
| `EmailAddress` | body | a string | no |  |
| `ContactNumber` | body | a string | no |  |
| `AccountNumber` | body | a string | no |  |
| `CompanyNumber` | body | a string | no |  |
| `Phones` | body | a list, each an object with `PhoneType?` (a string), `PhoneNumber?` (a string), `PhoneAreaCode?` (a string), `PhoneCountryCode?` (a string) | no | PhoneType: DEFAULT, DDI, MOBILE or FAX. |
| `Addresses` | body | a list, each an object with `AddressType?` (a string), `AddressLine1?` (a string), `AddressLine2?` (a string), `City?` (a string), `Region?` (a string), `PostalCode?` (a string), `Country?` (a string), `AttentionTo?` (a string) | no | AddressType: POBOX or STREET. |

Returns an object with `Contacts` (a list, each an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string)).

### `contacts.update`

`POST /Contacts/{ContactID}` · [docs](https://developer.xero.com/documentation/api/accounting/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ContactID` | path | a string | yes |  |
| `Name` | body | a string | no |  |
| `FirstName` | body | a string | no |  |
| `LastName` | body | a string | no |  |
| `EmailAddress` | body | a string | no |  |
| `ContactNumber` | body | a string | no |  |
| `AccountNumber` | body | a string | no |  |
| `CompanyNumber` | body | a string | no |  |
| `Phones` | body | a list, each an object with `PhoneType?` (a string), `PhoneNumber?` (a string), `PhoneAreaCode?` (a string), `PhoneCountryCode?` (a string) | no | PhoneType: DEFAULT, DDI, MOBILE or FAX. |
| `Addresses` | body | a list, each an object with `AddressType?` (a string), `AddressLine1?` (a string), `AddressLine2?` (a string), `City?` (a string), `Region?` (a string), `PostalCode?` (a string), `Country?` (a string), `AttentionTo?` (a string) | no | AddressType: POBOX or STREET. |

Returns an object with `Contacts` (a list, each an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string)).

### `invoices.list`

`GET /Invoices` · [docs](https://developer.xero.com/documentation/api/accounting/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Statuses` | query | a string | no | A comma-separated list, such as DRAFT,AUTHORISED. |
| `ContactIDs` | query | a string | no | A comma-separated list of contact ids. |
| `SearchTerm` | query | a string | no | Searches InvoiceNumber and Reference. |
| `pageSize` | query | an integer | no | 100 by default, at most 1000. |
| `where` | query | a string | no | A filter on an element: Type=="ACCPAY" lists bills, Type=="ACCREC" sales invoices. |

Returns an object with `Invoices` (a list, each an object with `InvoiceID` (a string), `InvoiceNumber?` (a string), `Type?` (a string), `Status?` (a string), `Reference?` (a string), `Contact?` (an object with `ContactID?` (a string), `Name?` (a string)), `DueDateString?` (a string), `UpdatedDateUTC?` (a string)).

Paged (`page`): a walk reads the records at `Invoices`.

### `invoices.get`

`GET /Invoices/{InvoiceID}` · [docs](https://developer.xero.com/documentation/api/accounting/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `InvoiceID` | path | a string | yes |  |

Returns an object with `Invoices` (a list, each an object with `InvoiceID` (a string), `InvoiceNumber?` (a string), `Type?` (a string), `Status?` (a string), `Reference?` (a string), `Contact?` (an object with `ContactID?` (a string), `Name?` (a string)), `DueDateString?` (a string), `UpdatedDateUTC?` (a string)), or null when it is not found.

### `invoices.create`

`PUT /Invoices` · [docs](https://developer.xero.com/documentation/api/accounting/invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Type` | body | a string, one of `ACCREC`, `ACCPAY` | yes | ACCREC a sales invoice, ACCPAY a bill. |
| `Contact` | body | an object with `ContactID` (a string) | yes |  |
| `LineItems` | body | a list, each an object with `Description?` (a string), `Quantity?` (a string), `UnitAmount?` (a string), `AccountCode?` (a string), `ItemCode?` (a string), `TaxType?` (a string) | yes | At least one line; Quantity and UnitAmount as decimal strings ("100.00"), as the page shows them. |
| `Status` | body | `DRAFT` | yes |  |
| `Date` | body | a string | no | YYYY-MM-DD; today by default. |
| `DueDate` | body | a string | no | YYYY-MM-DD. |
| `InvoiceNumber` | body | a string | no |  |
| `Reference` | body | a string | no |  |
| `CurrencyCode` | body | a string | no |  |
| `LineAmountTypes` | body | a string, one of `Exclusive`, `Inclusive`, `NoTax` | no |  |

Returns an object with `Invoices` (a list, each an object with `InvoiceID` (a string), `InvoiceNumber?` (a string), `Type?` (a string), `Status?` (a string), `Reference?` (a string), `Contact?` (an object with `ContactID?` (a string), `Name?` (a string)), `DueDateString?` (a string), `UpdatedDateUTC?` (a string)).

### `accounts.list`

`GET /Accounts` · [docs](https://developer.xero.com/documentation/api/accounting/accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `Accounts` (a list, each an object with `AccountID` (a string), `Code?` (a string), `Name?` (a string), `Type?` (a string), `Status?` (a string), `Class?` (a string), `TaxType?` (a string), `UpdatedDateUTC?` (a string)).

### `items.list`

`GET /Items` · [docs](https://developer.xero.com/documentation/api/accounting/items)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `Items` (a list, each an object with `ItemID` (a string), `Code?` (a string), `Name?` (a string), `Description?` (a string), `IsSold?` (a boolean), `IsPurchased?` (a boolean), `UpdatedDateUTC?` (a string)).

### `taxRates.list`

`GET /TaxRates` · [docs](https://developer.xero.com/documentation/api/accounting/taxrates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `TaxRates` (a list, each an object with `TaxType` (a string), `Name?` (a string), `Status?` (a string), `ReportTaxType?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-xero-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/xero` once `webhooks: { secrets: { xero: secret } }` holds the secret.
