# Affinity

Generated from [`src/catalogue/affinity.ts`](../../src/catalogue/affinity.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.affinity.co/pages/external-api-v2/authentication>
- Id: `affinity`, imported from `0-integrations/catalogue/affinity`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.affinity.co`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Manage Apps in your Affinity settings ("Generate an API key" permission). The lists need the "Export All People directory", "Export All Organizations directory" and "Export data from Lists" permissions; the Essentials plan has no API calls. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.persons.list(…)`

`GET /v2/persons` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/get-all-persons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Yields each record: an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.persons.get(…)`

`GET /v2/persons/{personId}` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/get-a-single-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string), or `null` when it is not found.

### `api.persons.create(…)`

`POST /v2/persons` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/create-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | yes |  |
| `lastName` | body | a string, or null | yes |  |
| `primaryEmailAddress` | body | a string, or null | yes |  |
| `emailAddresses` | body | a list, each a string | no | At most 100. |

Returns an object with `id` (an integer), `firstName` (a string), `lastName?` (a string), `primaryEmailAddress?` (a string), `emailAddresses` (a list, each a string), `type` (a string).

### `api.persons.update(…)`

`POST /v2/persons/{personId}` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/update-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | an integer | yes |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string, or null | no |  |
| `primaryEmailAddress` | body | a string, or null | no |  |
| `emailAddresses` | body | a list, each a string | no | At most 100. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.companies.list(…)`

`GET /v2/companies` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/companies/get-all-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Yields each record: an object with `id` (an integer), `name` (a string), `domain?` (a string), `domains` (a list, each a string), `isGlobal` (a boolean).

Paged (`nextUrl`), read with `for await`.

### `api.opportunities.list(…)`

`GET /v2/opportunities` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/opportunities/get-all-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Items per page, 1 to 100 (100 by default). |

Yields each record: an object with `id` (an integer), `name` (a string), `listId` (an integer), `listName` (a string).

Paged (`nextUrl`), read with `for await`.
