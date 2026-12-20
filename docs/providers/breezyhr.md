# Breezy HR

Generated from [`src/catalogue/breezyhr.ts`](../../src/catalogue/breezyhr.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.breezy.hr/reference/authorization>
- Import: `import { breezyhr } from '0-integrations/catalogue/breezyhr'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.breezy.hr/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal Access Token | the user, secret | From My Settings \> API Keys \> Create API Key in Breezy (it starts with breezy\_pat\_ and is shown once). It acts as your user, in each company you belong to. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.breezy.hr/reference/listcompanies>)

Returns `{ _id: string; name?: string; friendly_id?: string; creation_date?: string; updated_date?: string }[]`.

### `api.positions.list(…)`

`GET /company/{companyId}/positions` · [docs](<https://developer.breezy.hr/reference/listpositions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `page_size` | query | `integer` | yes | Turns paging on; at most 50 a page. |
| `state` | query | `string` (`published`, `draft`, `archived`, `closed`, `pending`) | no | Without it, archived positions are left out. |

Yields `{ _id: string; name?: string; state?: string; friendly_id?: string; department?: string; pipeline_id?: string; creation_date?: string; updated_date?: string }`.

Paged (`page`), read with `for await`.

### `api.positions.get(…)`

`GET /company/{companyId}/position/{positionId}` · [docs](<https://developer.breezy.hr/reference/getposition>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `positionId` | path | `string` | yes |  |

Returns `{ _id: string; name?: string; state?: string; friendly_id?: string; department?: string; pipeline_id?: string; creation_date?: string; updated_date?: string }` (or `null` on 404).

### `api.candidates.list(…)`

`GET /company/{companyId}/position/{positionId}/candidates` · [docs](<https://developer.breezy.hr/reference/listcandidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `positionId` | path | `string` | yes |  |
| `page_size` | query | `integer` | yes | Turns paging on; at most 50 a page. |
| `stage_id` | query | `string` | no | Only the candidates in this pipeline stage. |

Yields `{ _id: string; name?: string; email_address?: string; phone_number?: string; headline?: string; origin?: string; creation_date?: string; updated_date?: string }`.

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /company/{companyId}/position/{positionId}/candidate/{candidateId}` · [docs](<https://developer.breezy.hr/reference/getcandidate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `positionId` | path | `string` | yes |  |
| `candidateId` | path | `string` | yes |  |

Returns `{ _id: string; name?: string; email_address?: string; phone_number?: string; headline?: string; origin?: string; creation_date?: string; updated_date?: string }` (or `null` on 404).

### `api.candidates.create(…)`

`POST /company/{companyId}/position/{positionId}/candidates` · [docs](<https://developer.breezy.hr/reference/addcandidate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `positionId` | path | `string` | yes |  |
| `stage_actions_enabled` | query | `false` | yes | Always false: no stage action runs. |
| `origin` | body | `"sourced"` | yes | Always sourced: no email goes to the candidate. |
| `name` | body | `string` | yes |  |
| `email_address` | body | `string` | no |  |
| `phone_number` | body | `string` | no |  |
| `summary` | body | `string` | no |  |
| `cover_letter` | body | `string` | no |  |
| `tags` | body | `string[]` | no |  |
| `source` | body | `string` | no | A source label, such as LinkedIn. |

Returns `{ _id: string; name?: string; email_address?: string; phone_number?: string; headline?: string; origin?: string; creation_date?: string; updated_date?: string }`.

### `api.notes.create(…)`

`POST /company/{companyId}/position/{positionId}/candidate/{candidateId}/stream` · [docs](<https://developer.breezy.hr/reference/postcandidatenote>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's \_id, from companies.list. |
| `positionId` | path | `string` | yes |  |
| `candidateId` | path | `string` | yes |  |
| `body` | body | `string` | yes |  |

Returns `{ _id: string; type?: string; timestamp?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hook-signature`.
Deduped on body `_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/breezyhr`.
