# BambooHR

Generated from [`src/catalogue/bamboohr.ts`](../../src/catalogue/bamboohr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bamboohr`, imported from `0-integrations/catalogue/bamboohr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://documentation.bamboohr.com/docs/getting-started.md
- Base URL: `https://{companyDomain}.bamboohr.com/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://{companyDomain}.bamboohr.com/authorize.php`; the code is exchanged at `https://{companyDomain}.bamboohr.com/token.php?request=token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyDomain` | Company domain | the person |  |  | The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com. |

- Scopes asked: `company:info`, `employee`, `time_off`, `time_off:requests`, `time_off:requests.write`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://{companyDomain}.bamboohr.com/token.php?request=token`.
- Revoke: none declared.

```ts
import { bamboohr } from '0-integrations/catalogue/bamboohr';

// In integrations({ ... }):
entries: [bamboohr],
oauth: { bamboohr: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/bamboohr; the person starts with a form posted to https://app.example.com/api/integrations/connect/bamboohr.
const api = await app.open(bamboohr, connectionId, owner);
const answer = await api?.employees.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyDomain` | Company domain | the person |  |  | The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com. |
| `apiKey` | API key | the person, secret |  |  | For your own company: BambooHR's developer terms allow API keys only for a customer's own internal systems, and an app for other companies signs in with OAuth. Find it under API Keys in the menu under your name; it reads what your BambooHR user can. |

```ts
import { bamboohr } from '0-integrations/catalogue/bamboohr';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(bamboohr, 'key')],

// The person's form posts { secret: { apiKey }, values: { companyDomain } } to https://app.example.com/api/integrations/connect/bamboohr.
const api = await app.open(bamboohr, connectionId, owner);
const answer = await api?.employees.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employees.list`

`GET /employees` · [docs](https://documentation.bamboohr.com/reference/list-employees.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | an integer | no | 250 by default, at most 2500. |

Returns an object with `data` (a list, each an object with `employeeId` (a string), `firstName?` (a string), `lastName?` (a string), `preferredName?` (a string), `jobTitleName?` (a string), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `employees.get`

`GET /employees/{id}` · [docs](https://documentation.bamboohr.com/reference/get-employee.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `fields` | query | `firstName,lastName,workEmail` | yes | The fields the entry reads: without fields the answer holds only the id. |

Returns an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `workEmail?` (a string), or null when it is not found.

### `timeOffRequests.list`

`GET /time-off/requests` · [docs](https://documentation.bamboohr.com/reference/list-time-off-requests-v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (an integer), `employeeId?` (an integer), `categoryId?` (an integer), `startDate?` (a string), `endDate?` (a string), `unit?` (a string), `status?` (a string), `requestedAt?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `timeOffRequests.get`

`GET /time-off/requests/{id}` · [docs](https://documentation.bamboohr.com/reference/get-time-off-request.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `employeeId?` (an integer), `categoryId?` (an integer), `startDate?` (a string), `endDate?` (a string), `unit?` (a string), `status?` (a string), `requestedAt?` (a string), or null when it is not found.

### `timeOffRequests.create`

`POST /time-off/requests` · [docs](https://documentation.bamboohr.com/reference/create-time-off-request-v1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employeeId` | body | an integer | yes |  |
| `categoryId` | body | an integer | yes | A time off type's id. |
| `startDate` | body | a string | yes | YYYY-MM-DD. |
| `endDate` | body | a string | yes | YYYY-MM-DD, inclusive. |
| `amount` | body | a number | yes | The whole range's amount in the type's unit, split evenly across its days with default hours. |
| `employeeNote` | body | a string | no | At most 1024 characters. |

Returns an object with `id` (an integer), `employeeId?` (an integer), `categoryId?` (an integer), `startDate?` (a string), `endDate?` (a string), `unit?` (a string), `status?` (a string), `requestedAt?` (a string).

### `timeOffTypes.list`

`GET /meta/time_off/types` · [docs](https://documentation.bamboohr.com/reference/list-time-off-types.md)

Returns an object with `timeOffTypes` (a list, each an object with `id` (a string), `name?` (a string), `units?` (a string)).
