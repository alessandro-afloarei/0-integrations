# QuickBooks Online

Generated from [`src/catalogue/quickbooks.ts`](../../src/catalogue/quickbooks.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0>
- Id: `quickbooks`, imported from `0-integrations/catalogue/quickbooks`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://quickbooks.api.intuit.com/v3/company/{realmId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.quickbooks` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://appcenter.intuit.com/connect/oauth2`; the code is exchanged at `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`; the access token is sent on every call as a Bearer token in `authorization`.

- `{realmId}`: kept at sign-in from the callback's `realmId`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/quickbooks`.
- Scopes asked: `com.intuit.quickbooks.accounting`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`.
- Revoke: RFC 7009 at `https://developer.api.intuit.com/v2/oauth2/tokens/revoke`, sending the refresh token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM Customer MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 active customers. |

Returns an object with `QueryResponse` (an object with `Customer?` (a list, each an object with `Id` (a string), `SyncToken?` (a string), `DisplayName?` (a string), `GivenName?` (a string), `FamilyName?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).

### `api.customers.get(…)`

`GET /customer/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/learn-basic-field-definitions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The entity's id, a string. |

Returns an object with `Customer` (an object with `Id` (a string), `SyncToken?` (a string), `DisplayName?` (a string), `GivenName?` (a string), `FamilyName?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string))).

### `api.customers.create(…)`

`POST /customer` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `DisplayName` | body | a string | no | Unique across customers, vendors and employees. |
| `GivenName` | body | a string | no |  |
| `FamilyName` | body | a string | no |  |
| `CompanyName` | body | a string | no |  |
| `BillAddr` | body | an object with `Line1?` (a string), `City?` (a string), `Country?` (a string), `PostalCode?` (a string) | no |  |

Give every argument of at least one set: `DisplayName`; or `GivenName`; or `FamilyName`.

Returns an object with `Customer` (an object with `Id` (a string), `SyncToken?` (a string), `DisplayName?` (a string), `GivenName?` (a string), `FamilyName?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string))).

### `api.customers.update(…)`

`POST /customer` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Id` | body | a string | yes |  |
| `SyncToken` | body | a string | yes | The customer's current SyncToken. |
| `sparse` | body | `true` | yes |  |
| `DisplayName` | body | a string | no | Unique across customers, vendors and employees. |
| `GivenName` | body | a string | no |  |
| `FamilyName` | body | a string | no |  |
| `CompanyName` | body | a string | no |  |
| `BillAddr` | body | an object with `Line1?` (a string), `City?` (a string), `Country?` (a string), `PostalCode?` (a string) | no |  |

Returns an object with `Customer` (an object with `Id` (a string), `SyncToken?` (a string), `DisplayName?` (a string), `GivenName?` (a string), `FamilyName?` (a string), `CompanyName?` (a string), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string))).

### `api.invoices.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM Invoice MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 invoices. |

Returns an object with `QueryResponse` (an object with `Invoice?` (a list, each an object with `Id` (a string), `SyncToken?` (a string), `DocNumber?` (a string), `TxnDate?` (a string), `DueDate?` (a string), `CustomerRef?` (an object with `value?` (a string), `name?` (a string)), `TotalAmt?` (a number), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).

### `api.invoices.get(…)`

`GET /invoice/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The entity's id, a string. |

Returns an object with `Invoice` (an object with `Id` (a string), `SyncToken?` (a string), `DocNumber?` (a string), `TxnDate?` (a string), `DueDate?` (a string), `CustomerRef?` (an object with `value?` (a string), `name?` (a string)), `TotalAmt?` (a number), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string))).

### `api.accounts.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM Account MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 active accounts. |

Returns an object with `QueryResponse` (an object with `Account?` (a list, each an object with `Id` (a string), `Name?` (a string), `AccountType?` (a string), `AccountSubType?` (a string), `Classification?` (a string), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).

### `api.bills.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM Bill MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 bills. |

Returns an object with `QueryResponse` (an object with `Bill?` (a list, each an object with `Id` (a string), `DocNumber?` (a string), `TxnDate?` (a string), `DueDate?` (a string), `VendorRef?` (an object with `value?` (a string), `name?` (a string)), `TotalAmt?` (a number), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).

### `api.bills.get(…)`

`GET /bill/{id}` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/rest-api-features>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The entity's id, a string. |

Returns an object with `Bill` (an object with `Id` (a string), `DocNumber?` (a string), `TxnDate?` (a string), `DueDate?` (a string), `VendorRef?` (an object with `value?` (a string), `name?` (a string)), `TotalAmt?` (a number), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string))).

### `api.items.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM Item MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 active items. |

Returns an object with `QueryResponse` (an object with `Item?` (a list, each an object with `Id` (a string), `Name?` (a string), `Description?` (a string), `Type?` (a string), `UnitPrice?` (a number), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).

### `api.taxRates.list(…)`

`GET /query` · [docs](<https://developer.intuit.com/app/developer/qbo/docs/learn/explore-the-quickbooks-online-api/data-queries>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `SELECT * FROM TaxRate MAXRESULTS 1000` | yes | The statement, fixed: the first 1,000 active tax rates. |

Returns an object with `QueryResponse` (an object with `TaxRate?` (a list, each an object with `Id?` (a string), `Name?` (a string), `Description?` (a string), `RateValue?` (a number), `Active?` (a boolean), `MetaData?` (an object with `CreateTime?` (a string), `LastUpdatedTime?` (a string)))).
