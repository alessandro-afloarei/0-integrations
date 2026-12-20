# Greenhouse

Generated from [`src/catalogue/greenhouse.ts`](../../src/catalogue/greenhouse.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://harvestdocs.greenhouse.io/docs/authentication>
- Import: `import { greenhouse } from '0-integrations/catalogue/greenhouse'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://harvest.greenhouse.io/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.greenhouse` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.greenhouse.io/authorize`; the code is exchanged at `https://auth.greenhouse.io/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Its list calls work only when a Site Admin authorizes it. It can also read candidates' postal addresses, home ones included, phone numbers and custom fields, and applications' answers and custom fields; custom fields can hold salaries and other compensation.”

- Redirect URI: `<baseUrl>/callback/greenhouse`.
- Scopes: `harvest:jobs:list`, `harvest:candidates:list`, `harvest:applications:list`, `harvest:job_interview_stages:list`, `harvest:users:list`, `harvest:notes:create`.
- Refresh: `https://auth.greenhouse.io/token`.
- Revoke: RFC 7009 at `https://auth.greenhouse.io/revoke`, sending refresh token, else access token.

### Token

Use `signInWith(greenhouse, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://auth.greenhouse.io/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user |  |
| `clientSecret` | Client secret | the user, secret | For your own Greenhouse account: API Credentials, Create new API credentials, Harvest V3 (OAuth), with the scopes harvest:jobs:list, harvest:candidates:list, harvest:applications:list, harvest:job\_interview\_stages:list, harvest:users:list, harvest:notes:create. |
| `userId` | User ID | the user | The numeric id of the Greenhouse user the token acts as, from that user's page URL. List calls need a Site Admin. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://harvestdocs.greenhouse.io/reference/get_v3-jobs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`open`, `draft`, `closed`) | no |  |
| `per_page` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; name?: string; status?: string; department_id?: integer; opened_at?: string; closed_at?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://harvestdocs.greenhouse.io/reference/get_v3-candidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Matches any of the candidate's addresses, in any case. |
| `per_page` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; first_name?: string; last_name?: string; company?: string; title?: string; email_addresses?: { value?: string; type?: string }[]; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.applications.list(…)`

`GET /applications` · [docs](<https://harvestdocs.greenhouse.io/reference/get_v3-applications>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate_ids` | query | `string` | no | Comma-separated candidate ids. |
| `job_ids` | query | `string` | no | Comma-separated job ids. |
| `status` | query | `string` (`rejected`, `hired`, `converted`, `in_process`, `active`) | no |  |
| `per_page` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; candidate_id?: integer; job_id?: integer; status?: string; stage_name?: string; prospect?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.jobInterviewStages.list(…)`

`GET /job_interview_stages` · [docs](<https://harvestdocs.greenhouse.io/reference/get_v3-job-interview-stages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `job_ids` | query | `string` | no | Comma-separated job ids. |
| `per_page` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; job_id?: integer; name?: string; sort_order?: integer; active?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://harvestdocs.greenhouse.io/reference/get_v3-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; name?: string; first_name?: string; last_name?: string; primary_email?: string; job_title?: string; deactivated?: boolean; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.notes.create(…)`

`POST /notes` · [docs](<https://harvestdocs.greenhouse.io/reference/post_v3-notes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate_id` | body | `integer` | yes |  |
| `body` | body | `string` | yes |  |
| `note_type` | body | `"NOTE"` | yes |  |
| `visibility` | body | `"private"` | yes | Users with the "see private notes" permission. |
| `application_id` | body | `integer` | no | Leave out for a note on the candidate alone. |

Returns `{ id: integer; candidate_id?: integer; application_id?: integer; type?: string; visibility?: string; user_id?: integer; created_at?: string; updated_at?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `signature` after `sha256 `.

Webhook endpoint: `<baseUrl>/webhooks/greenhouse`.
