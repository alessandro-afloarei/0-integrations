# Avalara AvaTax

Generated from [`src/catalogue/avalara.ts`](../../src/catalogue/avalara.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.avalara.com/avatax/authentication-in-rest/>
- Import: `import { avalara } from '0-integrations/catalogue/avalara'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{accountId}` and password `{licenseKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `rest.avatax.com` | `rest.avatax.com`, `sandbox-rest.avatax.com` | Production, or the sandbox: each has its own account and credentials. |
| `accountId` | Account ID | the user |  |  | Your AvaTax account ID number. |
| `licenseKey` | License key | the user, secret |  |  | An account administrator generates it under Settings, Reset License Key; an account has one, and a new one revokes the old at once. The API needs AvaTax's paid services (AvaTaxPro). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A filter statement (Filtering in REST). |
| `$top` | query | `integer` | no | Records a page: 1,000 at most. |
| `$orderBy` | query | `string` | no | e.g. id ASC. |

Yields `{ id: integer; companyCode?: string; name?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.list(…)`

`GET /companies/{companyId}/customers` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `integer` | yes | The AvaTax company's ID number: an id from companies.list. |
| `$filter` | query | `string` | no | A filter statement (Filtering in REST). |
| `$top` | query | `integer` | no | Records a page: 1,000 at most. |
| `$orderBy` | query | `string` | no | e.g. id ASC. |

Yields `{ id: integer; companyId?: integer; customerCode?: string; name?: string; emailAddress?: string; country?: string; region?: string; modifiedDate?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /companies/{companyId}/customers/{customerCode}` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `integer` | yes | The AvaTax company's ID number: an id from companies.list. |
| `customerCode` | path | `string` | yes |  |

Returns `{ id: integer; companyId?: integer; customerCode?: string; name?: string; emailAddress?: string; country?: string; region?: string; modifiedDate?: string }`.

### `api.transactions.list(…)`

`GET /companies/{companyCode}/transactions` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyCode` | path | `string` | yes | A companyCode from companies.list; replace / with \_-ava2f-\_, + with \_-ava2b-\_, ? with \_-ava3f-\_, % with \_-ava25-\_, # with \_-ava23-\_. |
| `$filter` | query | `string` | no | A filter statement; without a date criterion, only the past 30 days. |
| `$top` | query | `integer` | no | Records a page: 1,000 at most. |
| `$orderBy` | query | `string` | no | e.g. id ASC. |

Yields `{ id: integer; code?: string; companyId?: integer; date?: string; status?: string; type?: string; customerCode?: string; currencyCode?: string }`.

Paged (`offset`), read with `for await`.

### `api.transactions.get(…)`

`GET /companies/{companyCode}/transactions/{transactionCode}` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyCode` | path | `string` | yes | A companyCode from companies.list; replace / with \_-ava2f-\_, + with \_-ava2b-\_, ? with \_-ava3f-\_, % with \_-ava25-\_, # with \_-ava23-\_. |
| `transactionCode` | path | `string` | yes | Replace / with \_-ava2f-\_, + with \_-ava2b-\_, ? with \_-ava3f-\_, % with \_-ava25-\_, # with \_-ava23-\_. |
| `documentType` | query | `string` | no | Which one, where several share the code (SalesInvoices by default). |

Returns `{ id: integer; code?: string; companyId?: integer; date?: string; status?: string; type?: string; customerCode?: string; currencyCode?: string }`.

### `api.items.list(…)`

`GET /companies/{companyId}/items` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `integer` | yes | The AvaTax company's ID number: an id from companies.list. |
| `$filter` | query | `string` | no | A filter statement (Filtering in REST). |
| `$top` | query | `integer` | no | Records a page: 1,000 at most. |
| `$orderBy` | query | `string` | no | e.g. id ASC. |

Yields `{ id: integer; companyId?: integer; itemCode?: string; taxCode?: string; description?: string; itemGroup?: string; category?: string; modifiedDate?: string }`.

Paged (`offset`), read with `for await`.

### `api.taxCodes.list(…)`

`GET /definitions/taxcodes` · [docs](<https://developer.avalara.com/products/avatax/api.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A filter statement (Filtering in REST). |
| `$top` | query | `integer` | no | Records a page: 1,000 at most. |
| `$orderBy` | query | `string` | no | e.g. id ASC. |

Yields `{ id: integer; taxCode?: string; taxCodeTypeId?: string; description?: string; parentTaxCode?: string; isActive?: boolean }`.

Paged (`offset`), read with `for await`.
