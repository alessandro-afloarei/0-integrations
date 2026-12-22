# Affinity

Generated from [`src/catalogue/affinity.ts`](../../src/catalogue/affinity.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.affinity.co/pages/external-api-v2/authentication>
- Import: `import { affinity } from '0-integrations/catalogue/affinity'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.affinity.co`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Manage Apps in your Affinity settings ("Generate an API key" permission). The lists need the "Export All People directory", "Export All Organizations directory" and "Export data from Lists" permissions; the Essentials plan has no API calls. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.persons.list(…)`

`GET /v2/persons` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/get-all-persons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Items per page, 1 to 100 (100 by default). |

Yields `{ id: integer; firstName: string; lastName?: string; primaryEmailAddress?: string; emailAddresses: string[]; type: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.persons.get(…)`

`GET /v2/persons/{personId}` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/get-a-single-person>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `personId` | path | `integer` | yes |

Returns `{ id: integer; firstName: string; lastName?: string; primaryEmailAddress?: string; emailAddresses: string[]; type: string }` (or `null` on 404).

### `api.persons.create(…)`

`POST /v2/persons` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/create-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | `string` | yes |  |
| `lastName` | body | `string` or `null` | yes |  |
| `primaryEmailAddress` | body | `string` or `null` | yes |  |
| `emailAddresses` | body | `string[]` | no | At most 100. |

Returns `{ id: integer; firstName: string; lastName?: string; primaryEmailAddress?: string; emailAddresses: string[]; type: string }`.

### `api.persons.update(…)`

`POST /v2/persons/{personId}` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/persons/update-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | `integer` | yes |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` or `null` | no |  |
| `primaryEmailAddress` | body | `string` or `null` | no |  |
| `emailAddresses` | body | `string[]` | no | At most 100. |

Returns provider response as-is (or `null` when empty).

### `api.companies.list(…)`

`GET /v2/companies` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/companies/get-all-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Items per page, 1 to 100 (100 by default). |

Yields `{ id: integer; name: string; domain?: string; domains: string[]; isGlobal: boolean }`.

Paged (`nextUrl`), read with `for await`.

### `api.opportunities.list(…)`

`GET /v2/opportunities` · [docs](<https://developer.affinity.co/api-reference/2026-09-17/opportunities/get-all-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Items per page, 1 to 100 (100 by default). |

Yields `{ id: integer; name: string; listId: integer; listName: string }`.

Paged (`nextUrl`), read with `for await`.
