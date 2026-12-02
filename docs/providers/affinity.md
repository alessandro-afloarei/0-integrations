# Affinity

Generated from [`src/catalogue/affinity.ts`](../../src/catalogue/affinity.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `affinity`, imported from `0-integrations/catalogue/affinity`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.affinity.co/pages/external-api-v2/authentication
- Base URL: `https://api.affinity.co`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Manage Apps in your Affinity settings ("Generate an API key" permission). The lists need the "Export All People directory", "Export All Organizations directory" and "Export data from Lists" permissions; the Essentials plan has no API calls. |

```ts
import { affinity } from '0-integrations/catalogue/affinity';

// In integrations({ ... }):
entries: [affinity],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/affinity.
const api = await app.open(affinity, connectionId, owner);
const answer = await api?.persons.list();
```

## Operations

A key ending in `?` may be missing or null.

### `persons.list`

`GET /v2/persons` · [docs](https://developer.affinity.co/api-reference/2026-09-17/persons/get-all-persons)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Returns an object with `data` (a list, each an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `persons.get`

`GET /v2/persons/{personId}` · [docs](https://developer.affinity.co/api-reference/2026-09-17/persons/get-a-single-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string), or null when it is not found.

### `persons.create`

`POST /v2/persons` · [docs](https://developer.affinity.co/api-reference/2026-09-17/persons/create-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | yes |  |
| `lastName` | body | a string, or null | yes |  |
| `primaryEmailAddress` | body | a string, or null | yes |  |
| `emailAddresses` | body | a list, each a string | no | At most 100. |

Returns an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string).

### `persons.update`

`POST /v2/persons/{personId}` · [docs](https://developer.affinity.co/api-reference/2026-09-17/persons/update-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | an integer | yes |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string, or null | no |  |
| `primaryEmailAddress` | body | a string, or null | no |  |
| `emailAddresses` | body | a list, each a string | no | At most 100. |

Returns the answer as the provider sends it: the entry declares no shape.

### `companies.list`

`GET /v2/companies` · [docs](https://developer.affinity.co/api-reference/2026-09-17/companies/get-all-companies)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Returns an object with `data` (a list, each an object with `id` (an integer), `name` (a string), `domain?` (a string), `domains` (a list, each a string), `isGlobal` (a boolean)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `opportunities.list`

`GET /v2/opportunities` · [docs](https://developer.affinity.co/api-reference/2026-09-17/opportunities/get-all-opportunities)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Returns an object with `data` (a list, each an object with `id` (an integer), `name` (a string), `listId` (an integer), `listName` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.
