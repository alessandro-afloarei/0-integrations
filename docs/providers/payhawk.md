# Payhawk

Generated from [`src/catalogue/payhawk.ts`](../../src/catalogue/payhawk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://payhawk.com/help/overview-of-the-payhawk-developer-api>
- Id: `payhawk`, imported from `0-integrations/catalogue/payhawk`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.payhawk.io/api/v3/accounts/{accountId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-payhawk-apikey` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  | The account parameter of your Payhawk Web Portal address, as payhawk\_demo\_6fc0db9a in https://portal.payhawk.com/?account=payhawk\_demo\_6fc0db9a. |
| `apiKey` | API key | the person, secret |  |  | Made in the Payhawk Web Portal under Settings, Integrations, Available integrations, API connection, by a Payhawk Administrator or IT Administrator. Choose Full access: a Read-only key cannot create suppliers. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /fund-accounts` · [docs](<https://developers.payhawk.com/#/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts>)

Returns an object with `items` (a list, each an object with `id` (a string), `currency?` (a string), `type?` (a string), `status?` (a string), `balance?` (an object with `availableAmount?` (a number), `reservedAmount?` (a number))).

### `api.accounts.get(…)`

`GET /fund-accounts/{fundAccountId}` · [docs](<https://developers.payhawk.com/#/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts__fundAccountId_>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fundAccountId` | path | a string | yes |  |

Returns an object with `id` (a string), `currency?` (a string), `type?` (a string), `status?` (a string), `balance?` (an object with `availableAmount?` (a number), `reservedAmount?` (a number)), or `null` when it is not found.

### `api.expenses.list(…)`

`GET /expenses` · [docs](<https://developers.payhawk.com/#/Expenses/get_api_v3_accounts__accountId__expenses>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A JSON filter expression, as text. |
| `$orderBy` | query | a string | no | A JSON sort expression, as text. |
| `$take` | query | an integer | no | 1000 by default, at most 10000. |

Yields each record: an object with `id` (a string), `title?` (a string), `type?` (a string), `status?` (a string), `isPaid?` (a boolean), `createdAt?` (a string), `settledAt?` (a string), `reconciliation?` (an object with `totalAmount?` (a number), `currency?` (a string)).

Paged (`offset`), read with `for await`.

### `api.expenses.get(…)`

`GET /expenses/{expenseId}` · [docs](<https://developers.payhawk.com/#/Expenses/get_api_v3_accounts__accountId__expenses__expenseId_>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `expenseId` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `type?` (a string), `status?` (a string), `isPaid?` (a boolean), `createdAt?` (a string), `settledAt?` (a string), `reconciliation?` (an object with `totalAmount?` (a number), `currency?` (a string)), or `null` when it is not found.

### `api.cards.list(…)`

`GET /cards` · [docs](<https://developers.payhawk.com/#/Cards/get_api_v3_accounts__accountId__cards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A JSON filter expression, as text. |
| `$take` | query | an integer | no | At most this many records a page. |

Yields each record: an object with `id` (a string), `name?` (a string), `userId?` (a string), `fundAccountId?` (a string), `status?` (a string), `currency?` (a string), `isPhysical?` (a boolean), `lastDigits?` (a string).

Paged (`offset`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.payhawk.com/#/Accounts/get_api_v3_accounts__accountId__users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A JSON filter expression, as text. |

Returns an object with `items` (a list, each an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `role?` (a string), `createdAt?` (a string), `externalId?` (a string)).

### `api.suppliers.list(…)`

`GET /suppliers` · [docs](<https://developers.payhawk.com/#/Suppliers/get_api_v3_accounts__accountId__suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A JSON filter expression, as text; active suppliers when left out. |
| `$take` | query | an integer | no | At most this many records a page. |

Yields each record: an object with `id` (a string), `name?` (a string), `countryCode?` (a string), `status?` (a string), `contactName?` (a string), `contactEmail?` (a string), `contactPhone?` (a string), `address?` (a string).

Paged (`offset`), read with `for await`.

### `api.suppliers.get(…)`

`GET /suppliers/{supplierId}` · [docs](<https://developers.payhawk.com/#/Suppliers/get_api_v3_accounts__accountId__suppliers__supplierId_>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `supplierId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `countryCode?` (a string), `status?` (a string), `contactName?` (a string), `contactEmail?` (a string), `contactPhone?` (a string), `address?` (a string), or `null` when it is not found.

### `api.suppliers.create(…)`

`POST /suppliers` · [docs](<https://developers.payhawk.com/#/Suppliers/post_api_v3_accounts__accountId__suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `contactName` | body | a string | no |  |
| `contactEmail` | body | a string | no |  |
| `contactPhone` | body | a string | no |  |
| `address` | body | a string | no |  |
| `countryCode` | body | a string | no | The short code of its country. |
| `postalAddress` | body | an object with `address?` (a string), `address2?` (a string), `city?` (a string), `state?` (a string), `postalCode?` (a string) | no | Its country is taken from countryCode. |

Returns an object with `id` (a string), `name?` (a string), `countryCode?` (a string), `status?` (a string), `contactName?` (a string), `contactEmail?` (a string), `contactPhone?` (a string), `address?` (a string).
