# folk

Generated from [`src/catalogue/folk.ts`](../../src/catalogue/folk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.folk.app/api-reference/authentication>
- Import: `import { folk } from '0-integrations/catalogue/folk'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.folk.app`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From your workspace settings, under API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.list(…)`

`GET /v1/people` · [docs](<https://developer.folk.app/api-reference/people/list-people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |

Yields `{ id: string; fullName: string; firstName: string; lastName: string; jobTitle?: string; emails: string[]; companies: { id: string; name?: string }[]; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.people.search(…)`

`GET /v1/people` · [docs](<https://developer.folk.app/api-reference/filtering>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[emails][eq]` | query | `string` | yes | An email the person has: the list filtered to the people who have it. |
| `limit` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |

Yields `{ id: string; fullName: string; firstName: string; lastName: string; jobTitle?: string; emails: string[]; companies: { id: string; name?: string }[]; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.people.get(…)`

`GET /v1/people/{personId}` · [docs](<https://developer.folk.app/api-reference/people/get-a-person>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `personId` | path | `string` | yes |

Returns `{ data: { id: string; fullName: string; firstName: string; lastName: string; jobTitle?: string; emails: string[]; companies: { id: string; name?: string }[]; createdAt?: string } }` (or `null` on 404).

### `api.people.create(…)`

`POST /v1/people` · [docs](<https://developer.folk.app/api-reference/people/create-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `fullName` | body | `string` | no |  |
| `jobTitle` | body | `string` | no |  |
| `emails` | body | `string[]` | no | At most 20; the first is the primary email. |
| `companies` | body | `{ id?: string; name?: string }[]` | no | Each an `id`, or a `name` (a company of that name is made if none exists); the first is the primary. |

Returns `{ data: { id: string; fullName: string; firstName: string; lastName: string; jobTitle?: string; emails: string[]; companies: { id: string; name?: string }[]; createdAt?: string } }`.

### `api.people.update(…)`

`PATCH /v1/people/{personId}` · [docs](<https://developer.folk.app/api-reference/people/update-a-person>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | path | `string` | yes |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `fullName` | body | `string` | no |  |
| `jobTitle` | body | `string` | no |  |
| `emails` | body | `string[]` | no | At most 20; the first is the primary email. |
| `companies` | body | `{ id?: string; name?: string }[]` | no | Each an `id`, or a `name` (a company of that name is made if none exists); the first is the primary. |

Returns `{ data: { id: string; fullName: string; firstName: string; lastName: string; jobTitle?: string; emails: string[]; companies: { id: string; name?: string }[]; createdAt?: string } }`.

### `api.companies.list(…)`

`GET /v1/companies` · [docs](<https://developer.folk.app/api-reference/companies/list-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |

Yields `{ id: string; name: string; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.deals.list(…)`

`GET /v1/groups/{groupId}/{objectType}` · [docs](<https://developer.folk.app/api-reference/custom-objects/list-objects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `groupId` | path | `string` | yes |  |
| `objectType` | path | `string` | yes | The object type as the group names it, case-sensitive: `Deals` by folk's convention. |
| `limit` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |

Yields `{ id: string; name: string; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/folk`.
