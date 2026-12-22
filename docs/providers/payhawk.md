# Payhawk

Generated from [`src/catalogue/payhawk.ts`](../../src/catalogue/payhawk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://payhawk.com/help/overview-of-the-payhawk-developer-api>
- Import: `import { payhawk } from '0-integrations/catalogue/payhawk'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.payhawk.io/api/v3/accounts/{accountId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-payhawk-apikey` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accountId` | Account ID | the user | The account parameter of your Payhawk Web Portal address, as payhawk\_demo\_6fc0db9a in https://portal.payhawk.com/?account=payhawk\_demo\_6fc0db9a. |
| `apiKey` | API key | the user, secret | Made in the Payhawk Web Portal under Settings, Integrations, Available integrations, API connection, by a Payhawk Administrator or IT Administrator. Choose Full access: a Read-only key cannot create suppliers. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /fund-accounts` · [docs](<https://developers.payhawk.com/#/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts>)

Returns `{ items: { id: string; currency?: string; type?: string; status?: string; balance?: { availableAmount?: number; reservedAmount?: number } }[] }`.

### `api.accounts.get(…)`

`GET /fund-accounts/{fundAccountId}` · [docs](<https://developers.payhawk.com/#/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts__fundAccountId_>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `fundAccountId` | path | `string` | yes |

Returns `{ id: string; currency?: string; type?: string; status?: string; balance?: { availableAmount?: number; reservedAmount?: number } }` (or `null` on 404).

### `api.expenses.list(…)`

`GET /expenses` · [docs](<https://developers.payhawk.com/#/Expenses/get_api_v3_accounts__accountId__expenses>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A JSON filter expression, as text. |
| `$orderBy` | query | `string` | no | A JSON sort expression, as text. |
| `$take` | query | `integer` | no | 1000 by default, at most 10000. |

Yields `{ id: string; title?: string; type?: string; status?: string; isPaid?: boolean; createdAt?: string; settledAt?: string; reconciliation?: { totalAmount?: number; currency?: string } }`.

Paged (`offset`), read with `for await`.

### `api.expenses.get(…)`

`GET /expenses/{expenseId}` · [docs](<https://developers.payhawk.com/#/Expenses/get_api_v3_accounts__accountId__expenses__expenseId_>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `expenseId` | path | `string` | yes |

Returns `{ id: string; title?: string; type?: string; status?: string; isPaid?: boolean; createdAt?: string; settledAt?: string; reconciliation?: { totalAmount?: number; currency?: string } }` (or `null` on 404).

### `api.cards.list(…)`

`GET /cards` · [docs](<https://developers.payhawk.com/#/Cards/get_api_v3_accounts__accountId__cards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A JSON filter expression, as text. |
| `$take` | query | `integer` | no | At most this many records a page. |

Yields `{ id: string; name?: string; userId?: string; fundAccountId?: string; status?: string; currency?: string; isPhysical?: boolean; lastDigits?: string }`.

Paged (`offset`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.payhawk.com/#/Accounts/get_api_v3_accounts__accountId__users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A JSON filter expression, as text. |

Returns `{ items: { id: string; email?: string; firstName?: string; lastName?: string; role?: string; createdAt?: string; externalId?: string }[] }`.

### `api.suppliers.list(…)`

`GET /suppliers` · [docs](<https://developers.payhawk.com/#/Suppliers/get_api_v3_accounts__accountId__suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | `string` | no | A JSON filter expression, as text; active suppliers when left out. |
| `$take` | query | `integer` | no | At most this many records a page. |

Yields `{ id: string; name?: string; countryCode?: string; status?: string; contactName?: string; contactEmail?: string; contactPhone?: string; address?: string }`.

Paged (`offset`), read with `for await`.

### `api.suppliers.get(…)`

`GET /suppliers/{supplierId}` · [docs](<https://developers.payhawk.com/#/Suppliers/get_api_v3_accounts__accountId__suppliers__supplierId_>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `supplierId` | path | `string` | yes |

Returns `{ id: string; name?: string; countryCode?: string; status?: string; contactName?: string; contactEmail?: string; contactPhone?: string; address?: string }` (or `null` on 404).

### `api.suppliers.create(…)`

`POST /suppliers` · [docs](<https://developers.payhawk.com/#/Suppliers/post_api_v3_accounts__accountId__suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `contactName` | body | `string` | no |  |
| `contactEmail` | body | `string` | no |  |
| `contactPhone` | body | `string` | no |  |
| `address` | body | `string` | no |  |
| `countryCode` | body | `string` | no | The short code of its country. |
| `postalAddress` | body | `{ address?: string; address2?: string; city?: string; state?: string; postalCode?: string }` | no | Its country is taken from countryCode. |

Returns `{ id: string; name?: string; countryCode?: string; status?: string; contactName?: string; contactEmail?: string; contactPhone?: string; address?: string }`.
