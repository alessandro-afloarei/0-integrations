# QuickBooks Online

Generated from [`src/catalogue/quickbooks.ts`](../../src/catalogue/quickbooks.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0>
- Import: `import { quickbooks } from '0-integrations/catalogue/quickbooks'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://quickbooks.api.intuit.com/v3/company/{realmId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.quickbooks` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://appcenter.intuit.com/connect/oauth2`; the code is exchanged at `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`; the access token is sent as a Bearer token in `authorization`.

- `{realmId}`: kept at sign-in from the callback's `realmId`.

- Redirect URI: `<baseUrl>/callback/quickbooks`.
- Scopes: `com.intuit.quickbooks.accounting`.
- Refresh: `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`.
- Revoke: RFC 7009 at `https://developer.api.intuit.com/v2/oauth2/tokens/revoke`, sending refresh token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM Customer MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 active customers. |

Returns `{ QueryResponse: { Customer?: { Id: string; SyncToken?: string; DisplayName?: string; GivenName?: string; FamilyName?: string; CompanyName?: string; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.

### `api.customers.get(…)`

`GET /customer/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/learn-basic-field-definitions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The entity's id, a string. |

Returns `{ Customer: { Id: string; SyncToken?: string; DisplayName?: string; GivenName?: string; FamilyName?: string; CompanyName?: string; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } } }`.

### `api.customers.create(…)`

`POST /customer` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `DisplayName` | body | `string` | no | Unique across customers, vendors and employees. |
| `GivenName` | body | `string` | no |  |
| `FamilyName` | body | `string` | no |  |
| `CompanyName` | body | `string` | no |  |
| `BillAddr` | body | `{ Line1?: string; City?: string; Country?: string; PostalCode?: string }` | no |  |

Require at least one set: `DisplayName`; or `GivenName`; or `FamilyName`.

Returns `{ Customer: { Id: string; SyncToken?: string; DisplayName?: string; GivenName?: string; FamilyName?: string; CompanyName?: string; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } } }`.

### `api.customers.update(…)`

`POST /customer` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Id` | body | `string` | yes |  |
| `SyncToken` | body | `string` | yes | The customer's current SyncToken. |
| `sparse` | body | `true` | yes |  |
| `DisplayName` | body | `string` | no | Unique across customers, vendors and employees. |
| `GivenName` | body | `string` | no |  |
| `FamilyName` | body | `string` | no |  |
| `CompanyName` | body | `string` | no |  |
| `BillAddr` | body | `{ Line1?: string; City?: string; Country?: string; PostalCode?: string }` | no |  |

Returns `{ Customer: { Id: string; SyncToken?: string; DisplayName?: string; GivenName?: string; FamilyName?: string; CompanyName?: string; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } } }`.

### `api.invoices.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM Invoice MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 invoices. |

Returns `{ QueryResponse: { Invoice?: { Id: string; SyncToken?: string; DocNumber?: string; TxnDate?: string; DueDate?: string; CustomerRef?: { value?: string; name?: string }; TotalAmt?: number; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.

### `api.invoices.get(…)`

`GET /invoice/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The entity's id, a string. |

Returns `{ Invoice: { Id: string; SyncToken?: string; DocNumber?: string; TxnDate?: string; DueDate?: string; CustomerRef?: { value?: string; name?: string }; TotalAmt?: number; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } } }`.

### `api.accounts.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM Account MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 active accounts. |

Returns `{ QueryResponse: { Account?: { Id: string; Name?: string; AccountType?: string; AccountSubType?: string; Classification?: string; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.

### `api.bills.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM Bill MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 bills. |

Returns `{ QueryResponse: { Bill?: { Id: string; DocNumber?: string; TxnDate?: string; DueDate?: string; VendorRef?: { value?: string; name?: string }; TotalAmt?: number; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.

### `api.bills.get(…)`

`GET /bill/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The entity's id, a string. |

Returns `{ Bill: { Id: string; DocNumber?: string; TxnDate?: string; DueDate?: string; VendorRef?: { value?: string; name?: string }; TotalAmt?: number; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } } }`.

### `api.items.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM Item MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 active items. |

Returns `{ QueryResponse: { Item?: { Id: string; Name?: string; Description?: string; Type?: string; UnitPrice?: number; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.

### `api.taxRates.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `"SELECT * FROM TaxRate MAXRESULTS 1000"` | yes | The statement, fixed: the first 1,000 active tax rates. |

Returns `{ QueryResponse: { TaxRate?: { Id?: string; Name?: string; Description?: string; RateValue?: number; Active?: boolean; MetaData?: { CreateTime?: string; LastUpdatedTime?: string } }[] } }`.
