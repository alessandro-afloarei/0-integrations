# Humaans

Generated from [`src/catalogue/humaans.ts`](../../src/catalogue/humaans.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `humaans`, imported from `0-integrations/catalogue/humaans`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.humaans.io/api/#authentication
- Base URL: `https://app.humaans.io/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | API access token | the person, secret |  |  | From the API tokens page in Humaans. This entry reads with the public:read scope, and orgModel:read for org units; a token acts within its creator's role, so make it as an Owner or Admin to read every profile. |

```ts
import { humaans } from '0-integrations/catalogue/humaans';

// In integrations({ ... }):
entries: [humaans],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/humaans.
const api = await app.open(humaans, connectionId, owner);
const answer = await api?.people.list();
```

## Operations

A key ending in `?` may be missing or null.

### `people.list`

`GET /people` · [docs](https://docs.humaans.io/api/#list-all-people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The work email. |
| `status` | query | a string, one of `all`, `newHire`, `active`, `offboarded` | no | `active` by default. |
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `status?` (a string), `locationId?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `people.get`

`GET /people/{id}` · [docs](https://docs.humaans.io/api/#retrieve-a-person)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `status?` (a string), `locationId?` (a string), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `orgUnits.list`

`GET /org-units` · [docs](https://docs.humaans.io/api/#list-all-org-units)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `code?` (a string), `parentId?` (a string), `orgHierarchyId?` (a string), `isArchived?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `locations.list`

`GET /locations` · [docs](https://docs.humaans.io/api/#list-all-locations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `label?` (a string), `code?` (a string), `city?` (a string), `countryCode?` (a string), `timezone?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `timeAway.list`

`GET /time-away` · [docs](https://docs.humaans.io/api/#list-all-time-away)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | query | a string | no |  |
| `requestStatus` | query | a string | no | `pending`, `approved` or `declined`, where approvals are on. |
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `personId?` (a string), `startDate?` (a string), `endDate?` (a string), `timeAwayTypeId?` (a string), `requestStatus?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `timeAway.get`

`GET /time-away/{id}` · [docs](https://docs.humaans.io/api/#retrieve-a-time-away)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `personId?` (a string), `startDate?` (a string), `endDate?` (a string), `timeAwayTypeId?` (a string), `requestStatus?` (a string), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `timeAwayTypes.list`

`GET /time-away-types` · [docs](https://docs.humaans.io/api/#list-all-time-away-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `category?` (a string), `baseType?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/humaans` once `webhooks: { secrets: { humaans: secret } }` holds the secret.
