# folk

Generated from [`src/catalogue/folk.ts`](../../src/catalogue/folk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `folk`, imported from `0-integrations/catalogue/folk`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.folk.app/api-reference/authentication
- Base URL: `https://api.folk.app`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From your workspace settings, under API. |

```ts
import { folk } from '0-integrations/catalogue/folk';

// In integrations({ ... }):
entries: [folk],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/folk.
const api = await app.open(folk, connectionId, owner);
const answer = await api?.people.list();
```

## Operations

A key ending in `?` may be missing or null.

### `people.list`

`GET /v1/people` · [docs](https://developer.folk.app/api-reference/people/list-people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (20 by default). |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `fullName` (a string), `firstName` (a string), `lastName` (a string), `jobTitle?` (a string), `emails` (a list, each a string), `companies` (a list, each an object with `id` (a string), `name?` (a string)), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.items`.

### `people.search`

`GET /v1/people` · [docs](https://developer.folk.app/api-reference/filtering)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[emails][eq]` | query | a string | yes | An email the person has: the list filtered to the people who have it. |
| `limit` | query | an integer | no | Items per page, 1 to 100 (20 by default). |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `fullName` (a string), `firstName` (a string), `lastName` (a string), `jobTitle?` (a string), `emails` (a list, each a string), `companies` (a list, each an object with `id` (a string), `name?` (a string)), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.items`.

### `people.get`

`GET /v1/people/{personId}` · [docs](https://developer.folk.app/api-reference/people/get-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `fullName` (a string), `firstName` (a string), `lastName` (a string), `jobTitle?` (a string), `emails` (a list, each a string), `companies` (a list, each an object with `id` (a string), `name?` (a string)), `createdAt?` (a string)), or null when it is not found.

### `people.create`

`POST /v1/people` · [docs](https://developer.folk.app/api-reference/people/create-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `fullName` | body | a string | no |  |
| `jobTitle` | body | a string | no |  |
| `emails` | body | a list, each a string | no | At most 20; the first is the primary email. |
| `companies` | body | a list, each an object with `id?` (a string), `name?` (a string) | no | Each an `id`, or a `name` (a company of that name is made if none exists); the first is the primary. |

Returns an object with `data` (an object with `id` (a string), `fullName` (a string), `firstName` (a string), `lastName` (a string), `jobTitle?` (a string), `emails` (a list, each a string), `companies` (a list, each an object with `id` (a string), `name?` (a string)), `createdAt?` (a string)).

### `people.update`

`PATCH /v1/people/{personId}` · [docs](https://developer.folk.app/api-reference/people/update-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | a string | yes |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `fullName` | body | a string | no |  |
| `jobTitle` | body | a string | no |  |
| `emails` | body | a list, each a string | no | At most 20; the first is the primary email. |
| `companies` | body | a list, each an object with `id?` (a string), `name?` (a string) | no | Each an `id`, or a `name` (a company of that name is made if none exists); the first is the primary. |

Returns an object with `data` (an object with `id` (a string), `fullName` (a string), `firstName` (a string), `lastName` (a string), `jobTitle?` (a string), `emails` (a list, each a string), `companies` (a list, each an object with `id` (a string), `name?` (a string)), `createdAt?` (a string)).

### `companies.list`

`GET /v1/companies` · [docs](https://developer.folk.app/api-reference/companies/list-companies)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (20 by default). |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name` (a string), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.items`.

### `deals.list`

`GET /v1/groups/{groupId}/{objectType}` · [docs](https://developer.folk.app/api-reference/custom-objects/list-objects)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `groupId` | path | a string | yes |  |
| `objectType` | path | a string | yes | The object type as the group names it, case-sensitive: `Deals` by folk's convention. |
| `limit` | query | an integer | no | Items per page, 1 to 100 (20 by default). |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name` (a string), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.items`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/folk` once `webhooks: { secrets: { folk: secret } }` holds the secret.
