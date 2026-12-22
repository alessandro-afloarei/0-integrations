# SmartRecruiters

Generated from [`src/catalogue/smartrecruiters.ts`](../../src/catalogue/smartrecruiters.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.smartrecruiters.com/docs/authentication>
- Import: `import { smartrecruiters } from '0-integrations/catalogue/smartrecruiters'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.smartrecruiters.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-smarttoken` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own SmartRecruiters organization: an API key an administrator makes in Credential Manager (New Credential, API Key). It reaches all of the organization's data. |

### Token

Use `signInWith(smartrecruiters, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://api.smartrecruiters.com/identity/oauth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user |  |
| `clientSecret` | Client secret | the user, secret | For your own organization: an OAuth client ID from Credential Manager, with a System role and the scopes candidates\_read, jobs\_read, users\_read, configuration\_read and user\_me\_read (users and configuration need an Admin role). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://developers.smartrecruiters.com/reference/candidatesall-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | no | Keyword search. |
| `jobId` | query | `string` | no | Candidates who applied for this job. |
| `status` | query | `string` (`LEAD`, `NEW`, `IN_REVIEW`, `INTERVIEW`, `OFFERED`, `HIRED`, `REJECTED`, `WITHDRAWN`, `TRANSFERRED`) | no |  |
| `limit` | query | `integer` | no | 10 by default (100 for users), at most 100. |

Yields `{ id: string; internal?: boolean; firstName?: string; lastName?: string; email?: string; createdOn?: string; updatedOn?: string; primaryAssignment?: { status?: string; job?: { id?: string } } }`.

Paged (`linkHeader`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://developers.smartrecruiters.com/reference/candidatesget-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; internal?: boolean; firstName?: string; lastName?: string; email?: string; createdOn?: string; updatedOn?: string; primaryAssignment?: { status?: string; job?: { id?: string } } }` (or `null` on 404).

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://developers.smartrecruiters.com/reference/jobsall-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `"job_id"` | yes | The order the next pages need. |
| `q` | query | `string` | no | Full-text search on the job title. |
| `statuses` | query | `string` (`CREATED`, `SOURCING`, `FILLED`, `INTERVIEW`, `OFFER`, `CANCELLED`, `ON_HOLD`) | no |  |
| `limit` | query | `integer` | no | 10 by default (100 for users), at most 100. |

Yields `{ id: string; title?: string; refNumber?: string; status?: string; postingStatus?: string; department?: { id?: string; label?: string }; createdOn?: string; updatedOn?: string }`.

Paged (`cursor`), read with `for await`.

### `api.jobs.get(…)`

`GET /jobs/{jobId}` · [docs](<https://developers.smartrecruiters.com/reference/jobsget-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `jobId` | path | `string` | yes |

Returns `{ id: string; title?: string; refNumber?: string; status?: string; postingStatus?: string; department?: { id?: string; label?: string }; createdOn?: string; updatedOn?: string }` (or `null` on 404).

### `api.hiringProcesses.list(…)`

`GET /configuration/hiring-processes` · [docs](<https://developers.smartrecruiters.com/reference/configurationhiring-processall-1>)

Returns `{ content: { id: string; name?: string; active?: boolean }[] }`.

### `api.users.list(…)`

`GET /user-api/v201804/users` · [docs](<https://developers.smartrecruiters.com/reference/usersall-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | no | Search on first name, last name and email. |
| `limit` | query | `integer` | no | 10 by default (100 for users), at most 100. |

Yields `{ id: string; firstName?: string; lastName?: string; email?: string; active?: boolean; systemRole?: { id?: string }; updatedOn?: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

Header `x-token` matches the shared secret.
Deduped on `event-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/smartrecruiters`.
