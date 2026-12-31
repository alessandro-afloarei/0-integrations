# Xero

Generated from [`src/catalogue/xero.ts`](../../src/catalogue/xero.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.xero.com/documentation/guides/oauth2/auth-flow>
- Import: `import { xero } from '0-integrations/catalogue/xero'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.xero.com/api.xro/2.0`
- Base `api`: `https://api.xero.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.xero` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.xero.com/identity/connect/authorize`; the code is exchanged at `https://identity.xero.com/connect/token`; the access token is sent as a Bearer token in `authorization`.

- `{tenantId}`: kept at sign-in from the account lookup's answer at `0.tenantId`.

Before consenting, the user reads: “Its invoice permission also lets it change, delete and void invoices and bills, email sales invoices out of Xero, and manage credit notes, quotes, purchase orders and repeating invoices; its contact permission also manages contact groups.”

- Redirect URI: `<baseUrl>/callback/xero`.
- Scopes: `offline_access`, `accounting.contacts`, `accounting.invoices`, `accounting.settings.read`.
- Refresh: `https://identity.xero.com/connect/token`.
- Revoke: RFC 7009 at `https://identity.xero.com/connect/revocation`, sending refresh token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | `string` | no | Searches Name, FirstName, LastName, ContactNumber, CompanyNumber and EmailAddress. |
| `includeArchived` | query | `boolean` | no |  |
| `pageSize` | query | `integer` | no | 100 by default, at most 1000. |
| `where` | query | `string` | no | A filter on an element, such as Status=="ACTIVE". |

Yields `{ ContactID: string; Name?: string; FirstName?: string; LastName?: string; EmailAddress?: string; ContactNumber?: string; ContactStatus?: string; UpdatedDateUTC?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{ContactID}` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ContactID` | path | `string` | yes |

Returns `{ Contacts: { ContactID: string; Name?: string; FirstName?: string; LastName?: string; EmailAddress?: string; ContactNumber?: string; ContactStatus?: string; UpdatedDateUTC?: string }[] }` (or `null` on 404).

### `api.contacts.create(…)`

`PUT /Contacts` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Name` | body | `string` | yes |  |
| `FirstName` | body | `string` | no |  |
| `LastName` | body | `string` | no |  |
| `EmailAddress` | body | `string` | no |  |
| `ContactNumber` | body | `string` | no |  |
| `AccountNumber` | body | `string` | no |  |
| `CompanyNumber` | body | `string` | no |  |
| `Phones` | body | `{ PhoneType?: string; PhoneNumber?: string; PhoneAreaCode?: string; PhoneCountryCode?: string }[]` | no | PhoneType: DEFAULT, DDI, MOBILE or FAX. |
| `Addresses` | body | `{ AddressType?: string; AddressLine1?: string; AddressLine2?: string; City?: string; Region?: string; PostalCode?: string; Country?: string; AttentionTo?: string }[]` | no | AddressType: POBOX or STREET. |

Returns `{ Contacts: { ContactID: string; Name?: string; FirstName?: string; LastName?: string; EmailAddress?: string; ContactNumber?: string; ContactStatus?: string; UpdatedDateUTC?: string }[] }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 128 characters, sent as `idempotency-key`.

### `api.contacts.update(…)`

`POST /Contacts/{ContactID}` · [docs](<https://developer.xero.com/documentation/api/accounting/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ContactID` | path | `string` | yes |  |
| `Name` | body | `string` | no |  |
| `FirstName` | body | `string` | no |  |
| `LastName` | body | `string` | no |  |
| `EmailAddress` | body | `string` | no |  |
| `ContactNumber` | body | `string` | no |  |
| `AccountNumber` | body | `string` | no |  |
| `CompanyNumber` | body | `string` | no |  |
| `Phones` | body | `{ PhoneType?: string; PhoneNumber?: string; PhoneAreaCode?: string; PhoneCountryCode?: string }[]` | no | PhoneType: DEFAULT, DDI, MOBILE or FAX. |
| `Addresses` | body | `{ AddressType?: string; AddressLine1?: string; AddressLine2?: string; City?: string; Region?: string; PostalCode?: string; Country?: string; AttentionTo?: string }[]` | no | AddressType: POBOX or STREET. |

Returns `{ Contacts: { ContactID: string; Name?: string; FirstName?: string; LastName?: string; EmailAddress?: string; ContactNumber?: string; ContactStatus?: string; UpdatedDateUTC?: string }[] }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 128 characters, sent as `idempotency-key`.

### `api.invoices.list(…)`

`GET /Invoices` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Statuses` | query | `string` | no | A comma-separated list, such as DRAFT,AUTHORISED. |
| `ContactIDs` | query | `string` | no | A comma-separated list of contact ids. |
| `SearchTerm` | query | `string` | no | Searches InvoiceNumber and Reference. |
| `pageSize` | query | `integer` | no | 100 by default, at most 1000. |
| `where` | query | `string` | no | A filter on an element: Type=="ACCPAY" lists bills, Type=="ACCREC" sales invoices. |

Yields `{ InvoiceID: string; InvoiceNumber?: string; Type?: string; Status?: string; Reference?: string; Contact?: { ContactID?: string; Name?: string }; DueDateString?: string; UpdatedDateUTC?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /Invoices/{InvoiceID}` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `InvoiceID` | path | `string` | yes |

Returns `{ Invoices: { InvoiceID: string; InvoiceNumber?: string; Type?: string; Status?: string; Reference?: string; Contact?: { ContactID?: string; Name?: string }; DueDateString?: string; UpdatedDateUTC?: string }[] }` (or `null` on 404).

### `api.invoices.create(…)`

`PUT /Invoices` · [docs](<https://developer.xero.com/documentation/api/accounting/invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Type` | body | `string` (`ACCREC`, `ACCPAY`) | yes | ACCREC a sales invoice, ACCPAY a bill. |
| `Contact` | body | `{ ContactID: string }` | yes |  |
| `LineItems` | body | `{ Description?: string; Quantity?: string; UnitAmount?: string; AccountCode?: string; ItemCode?: string; TaxType?: string }[]` | yes | At least one line; Quantity and UnitAmount as decimal strings ("100.00"), as the page shows them. |
| `Status` | body | `"DRAFT"` | yes |  |
| `Date` | body | `string` | no | YYYY-MM-DD; today by default. |
| `DueDate` | body | `string` | no | YYYY-MM-DD. |
| `InvoiceNumber` | body | `string` | no |  |
| `Reference` | body | `string` | no |  |
| `CurrencyCode` | body | `string` | no |  |
| `LineAmountTypes` | body | `string` (`Exclusive`, `Inclusive`, `NoTax`) | no |  |

Returns `{ Invoices: { InvoiceID: string; InvoiceNumber?: string; Type?: string; Status?: string; Reference?: string; Contact?: { ContactID?: string; Name?: string }; DueDateString?: string; UpdatedDateUTC?: string }[] }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 128 characters, sent as `idempotency-key`.

### `api.accounts.list(…)`

`GET /Accounts` · [docs](<https://developer.xero.com/documentation/api/accounting/accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | A filter on an element, such as Status=="ACTIVE". |

Returns `{ Accounts: { AccountID: string; Code?: string; Name?: string; Type?: string; Status?: string; Class?: string; TaxType?: string; UpdatedDateUTC?: string }[] }`.

### `api.items.list(…)`

`GET /Items` · [docs](<https://developer.xero.com/documentation/api/accounting/items>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | A filter on an element, such as Status=="ACTIVE". |

Returns `{ Items: { ItemID: string; Code?: string; Name?: string; Description?: string; IsSold?: boolean; IsPurchased?: boolean; UpdatedDateUTC?: string }[] }`.

### `api.taxRates.list(…)`

`GET /TaxRates` · [docs](<https://developer.xero.com/documentation/api/accounting/taxrates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | query | `string` | no | A filter on an element, such as Status=="ACTIVE". |

Returns `{ TaxRates: { TaxType: string; Name?: string; Status?: string; ReportTaxType?: string }[] }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-xero-signature`.

Webhook endpoint: `<baseUrl>/webhooks/xero`.
