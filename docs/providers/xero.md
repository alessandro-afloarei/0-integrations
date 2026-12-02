# Xero

Generated from [`src/catalogue/xero.ts`](../../src/catalogue/xero.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.xero.com/documentation/guides/oauth2/auth-flow>
- Id: `xero`, imported from `0-integrations/catalogue/xero`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.xero.com/api.xro/2.0`
- The `api` base: `https://api.xero.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.xero` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.xero.com/identity/connect/authorize`; the code is exchanged at `https://identity.xero.com/connect/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{tenantId}`: kept at sign-in from the account lookup's answer at `0.tenantId`.

Before consenting, the person reads: “Its invoice permission also lets it change, delete and void invoices and bills, email sales invoices out of Xero, and manage credit notes, quotes, purchase orders and repeating invoices; its contact permission also manages contact groups.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/xero`.
- Scopes asked: `offline_access`, `accounting.contacts`, `accounting.invoices`, `accounting.settings.read`.
- Refresh: a grant with a refresh token is refreshed at `https://identity.xero.com/connect/token`.
- Revoke: RFC 7009 at `https://identity.xero.com/connect/revocation`, sending the refresh token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | a string | no | Searches Name, FirstName, LastName, ContactNumber, CompanyNumber and EmailAddress. |
| `includeArchived` | query | a boolean | no |  |
| `pageSize` | query | an integer | no | 100 by default, at most 1000. |
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Yields each record: an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{ContactID}` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ContactID` | path | a string | yes |  |

Returns an object with `Contacts` (a list, each an object with `ContactID` (a string), `Name?` (a string), `FirstName?` (a string), `LastName?` (a string), `EmailAddress?` (a string), `ContactNumber?` (a string), `ContactStatus?` (a string), `UpdatedDateUTC?` (a string)), or `null` when it is not found.

### `api.contacts.create(…)`

`PUT /Contacts` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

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

### `api.contacts.update(…)`

`POST /Contacts/{ContactID}` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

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

### `api.invoices.list(…)`

`GET /Invoices` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Statuses` | query | a string | no | A comma-separated list, such as DRAFT,AUTHORISED. |
| `ContactIDs` | query | a string | no | A comma-separated list of contact ids. |
| `SearchTerm` | query | a string | no | Searches InvoiceNumber and Reference. |
| `pageSize` | query | an integer | no | 100 by default, at most 1000. |
| `where` | query | a string | no | A filter on an element: Type=="ACCPAY" lists bills, Type=="ACCREC" sales invoices. |

Yields each record: an object with `InvoiceID` (a string), `InvoiceNumber?` (a string), `Type?` (a string), `Status?` (a string), `Reference?` (a string), `Contact?` (an object with `ContactID?` (a string), `Name?` (a string)), `DueDateString?` (a string), `UpdatedDateUTC?` (a string).

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /Invoices/{InvoiceID}` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `InvoiceID` | path | a string | yes |  |

Returns an object with `Invoices` (a list, each an object with `InvoiceID` (a string), `InvoiceNumber?` (a string), `Type?` (a string), `Status?` (a string), `Reference?` (a string), `Contact?` (an object with `ContactID?` (a string), `Name?` (a string)), `DueDateString?` (a string), `UpdatedDateUTC?` (a string)), or `null` when it is not found.

### `api.invoices.create(…)`

`PUT /Invoices` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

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

### `api.accounts.list(…)`

`GET /Accounts` · [docs](<https://developer.xero.com/documentation/api/accounting/accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `Accounts` (a list, each an object with `AccountID` (a string), `Code?` (a string), `Name?` (a string), `Type?` (a string), `Status?` (a string), `Class?` (a string), `TaxType?` (a string), `UpdatedDateUTC?` (a string)).

### `api.items.list(…)`

`GET /Items` · [docs](<https://developer.xero.com/documentation/api/accounting/items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `Items` (a list, each an object with `ItemID` (a string), `Code?` (a string), `Name?` (a string), `Description?` (a string), `IsSold?` (a boolean), `IsPurchased?` (a boolean), `UpdatedDateUTC?` (a string)).

### `api.taxRates.list(…)`

`GET /TaxRates` · [docs](<https://developer.xero.com/documentation/api/accounting/taxrates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | a string | no | A filter on an element, such as Status=="ACTIVE". |

Returns an object with `TaxRates` (a list, each an object with `TaxType` (a string), `Name?` (a string), `Status?` (a string), `ReportTaxType?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-xero-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/xero`.
