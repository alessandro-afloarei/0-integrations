# Humaans

Generated from [`src/catalogue/humaans.ts`](../../src/catalogue/humaans.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.humaans.io/api/#authentication>
- Id: `humaans`, imported from `0-integrations/catalogue/humaans`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.humaans.io/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | API access token | the person, secret |  |  | From the API tokens page in Humaans. This entry reads with the public:read scope, and orgModel:read for org units; a token acts within its creator's role, so make it as an Owner or Admin to read every profile. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.people.list(…)`

`GET /people` · [docs](<https://docs.humaans.io/api/#list-all-people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The work email. |
| `status` | query | a string, one of `all`, `newHire`, `active`, `offboarded` | no | `active` by default. |
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Yields each record: an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `status?` (a string), `locationId?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people/{id}` · [docs](<https://docs.humaans.io/api/#retrieve-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `status?` (a string), `locationId?` (a string), `createdAt?` (a string), `updatedAt?` (a string), or `null` when it is not found.

### `api.orgUnits.list(…)`

`GET /org-units` · [docs](<https://docs.humaans.io/api/#list-all-org-units>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `code?` (a string), `parentId?` (a string), `orgHierarchyId?` (a string), `isArchived?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.locations.list(…)`

`GET /locations` · [docs](<https://docs.humaans.io/api/#list-all-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Yields each record: an object with `id` (a string), `label?` (a string), `code?` (a string), `city?` (a string), `countryCode?` (a string), `timezone?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.timeAway.list(…)`

`GET /time-away` · [docs](<https://docs.humaans.io/api/#list-all-time-away>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | query | a string | no |  |
| `requestStatus` | query | a string | no | `pending`, `approved` or `declined`, where approvals are on. |
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Yields each record: an object with `id` (a string), `personId?` (a string), `startDate?` (a string), `endDate?` (a string), `timeAwayTypeId?` (a string), `requestStatus?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.timeAway.get(…)`

`GET /time-away/{id}` · [docs](<https://docs.humaans.io/api/#retrieve-a-time-away>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `personId?` (a string), `startDate?` (a string), `endDate?` (a string), `timeAwayTypeId?` (a string), `requestStatus?` (a string), `createdAt?` (a string), `updatedAt?` (a string), or `null` when it is not found.

### `api.timeAwayTypes.list(…)`

`GET /time-away-types` · [docs](<https://docs.humaans.io/api/#list-all-time-away-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | an integer | no | 100 by default, 250 at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `category?` (a string), `baseType?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/humaans`.
