# Harvest

Generated from [`src/catalogue/harvest.ts`](../../src/catalogue/harvest.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `harvest`, imported from `0-integrations/catalogue/harvest`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://help.getharvest.com/api-v2/authentication-api/authentication/authentication/
- Base URL: `https://api.harvestapp.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://id.getharvest.com/oauth2/authorize`; the code is exchanged at `https://id.getharvest.com/api/v2/oauth2/token`.

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://id.getharvest.com/api/v2/oauth2/token`.
- Revoke: none declared.

```ts
import { harvest } from '0-integrations/catalogue/harvest';

// In integrations({ ... }):
entries: [harvest],
oauth: { harvest: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/harvest; the person starts with a form posted to https://app.example.com/api/integrations/connect/harvest.
const api = await app.open(harvest, connectionId, owner);
const answer = await api?.clients.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  | One of the account IDs Harvest ID lists with your token. |
| `accessToken` | Personal access token | the person, secret |  |  | For your own account: a personal access token from the Developers section of Harvest ID. It reaches all your accounts. |

```ts
import { harvest } from '0-integrations/catalogue/harvest';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(harvest, 'key')],

// The person's form posts { secret: { accessToken }, values: { accountId } } to https://app.example.com/api/integrations/connect/harvest.
const api = await app.open(harvest, connectionId, owner);
const answer = await api?.clients.list();
```

## Operations

A key ending in `?` may be missing or null.

### `clients.list`

`GET /clients` · [docs](https://help.getharvest.com/api-v2/clients-api/clients/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `is_active` | query | a boolean | no |  |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 1 to 2000. |

Returns an object with `clients` (a list, each an object with `id` (an integer), `name?` (a string), `is_active?` (a boolean), `address?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `clients`.

### `clients.get`

`GET /clients/{clientId}` · [docs](https://help.getharvest.com/api-v2/clients-api/clients/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `is_active?` (a boolean), `address?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `clients.create`

`POST /clients` · [docs](https://help.getharvest.com/api-v2/clients-api/clients/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `address` | body | a string | no | The physical address; may hold new lines. |
| `currency` | body | a string | no | The client's currency code; the company's by default. |

Returns an object with `id` (an integer), `name?` (a string), `is_active?` (a boolean), `address?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string).

### `clients.update`

`PATCH /clients/{clientId}` · [docs](https://help.getharvest.com/api-v2/clients-api/clients/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientId` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `address` | body | a string | no | The physical address; may hold new lines. |
| `currency` | body | a string | no | The client's currency code; the company's by default. |

Returns an object with `id` (an integer), `name?` (a string), `is_active?` (a boolean), `address?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string).

### `invoices.list`

`GET /invoices` · [docs](https://help.getharvest.com/api-v2/invoices-api/invoices/invoices/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client_id` | query | an integer | no |  |
| `state` | query | a string, one of `draft`, `open`, `paid`, `closed` | no |  |
| `from` | query | a string | no | YYYY-MM-DD, on or after. |
| `to` | query | a string | no | YYYY-MM-DD, on or before. |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 1 to 2000. |

Returns an object with `invoices` (a list, each an object with `id` (an integer), `client?` (an object with `id?` (an integer), `name?` (a string)), `number?` (a string), `subject?` (a string), `state?` (a string), `issue_date?` (a string), `due_date?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `invoices`.

### `invoices.get`

`GET /invoices/{invoiceId}` · [docs](https://help.getharvest.com/api-v2/invoices-api/invoices/invoices/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `client?` (an object with `id?` (an integer), `name?` (a string)), `number?` (a string), `subject?` (a string), `state?` (a string), `issue_date?` (a string), `due_date?` (a string), `updated_at?` (a string), or null when it is not found.

### `expenses.list`

`GET /expenses` · [docs](https://help.getharvest.com/api-v2/expenses-api/expenses/expenses/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client_id` | query | an integer | no |  |
| `is_billed` | query | a boolean | no |  |
| `approval_status` | query | a string, one of `unsubmitted`, `submitted`, `approved` | no |  |
| `from` | query | a string | no | YYYY-MM-DD, on or after. |
| `to` | query | a string | no | YYYY-MM-DD, on or before. |
| `updated_since` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 1 to 2000. |

Returns an object with `expenses` (a list, each an object with `id` (an integer), `client?` (an object with `id?` (an integer), `name?` (a string)), `notes?` (a string), `spent_date?` (a string), `approval_status?` (a string), `is_billed?` (a boolean), `expense_category?` (an object with `id?` (an integer), `name?` (a string)), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `expenses`.

### `expenses.get`

`GET /expenses/{expenseId}` · [docs](https://help.getharvest.com/api-v2/expenses-api/expenses/expenses/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `expenseId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `client?` (an object with `id?` (an integer), `name?` (a string)), `notes?` (a string), `spent_date?` (a string), `approval_status?` (a string), `is_billed?` (a boolean), `expense_category?` (an object with `id?` (an integer), `name?` (a string)), `updated_at?` (a string), or null when it is not found.
