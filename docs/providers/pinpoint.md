# Pinpoint

Generated from [`src/catalogue/pinpoint.ts`](../../src/catalogue/pinpoint.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.pinpointhq.com/docs/authentication>
- Import: `import { pinpoint } from '0-integrations/catalogue/pinpoint'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.pinpointhq.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Subdomain | the user | The subdomain you see when you sign in to Pinpoint: the acme of acme.pinpointhq.com. |
| `vendorName` | Vendor name | the user | The name of the app calling Pinpoint for the company (Pinpoint asks third parties to send it on every request), such as awesome-hris. |
| `apiKey` | API key | the user, secret | From Settings \> API \& Webhooks \> API Keys in Pinpoint, with the Pinpoint API toggle on: a key with Read on jobs, candidates, applications, hiring workflows and users. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://developers.pinpointhq.com/reference/get-jobs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: string; attributes?: { title?: string; status?: string; visibility?: string; opened_at?: string; closed_at?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.jobs.get(…)`

`GET /jobs/{id}` · [docs](<https://developers.pinpointhq.com/reference/get-job>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { title?: string; status?: string; visibility?: string; opened_at?: string; closed_at?: string; created_at?: string; updated_at?: string } } }` (or `null` on 404).

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://developers.pinpointhq.com/reference/get-candidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[updated_at][gt]` | query | `string` | no | Only those updated after this time. |
| `page[size]` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: string; attributes?: { first_name?: string; last_name?: string; full_name?: string; email?: string; phone?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://developers.pinpointhq.com/reference/get-candidate>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { first_name?: string; last_name?: string; full_name?: string; email?: string; phone?: string; created_at?: string; updated_at?: string } } }` (or `null` on 404).

### `api.applications.list(…)`

`GET /applications` · [docs](<https://developers.pinpointhq.com/reference/get-applications>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job_id]` | query | `string` | no |  |
| `filter[candidate_id]` | query | `string` | no |  |
| `filter[stage_id]` | query | `string` | no |  |
| `page[size]` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: string; attributes?: { candidate_id?: integer; job_id?: integer; stage_id?: integer; hired_at?: string; rejected_at?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.hiringWorkflows.list(…)`

`GET /hiring_workflows` · [docs](<https://developers.pinpointhq.com/reference/get-hiring-workflows>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: string; attributes?: { name?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.pinpointhq.com/reference/get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: string; attributes?: { first_name?: string; last_name?: string; email?: string; created_at?: string; updated_at?: string } }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `pinpoint-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/pinpoint`.
