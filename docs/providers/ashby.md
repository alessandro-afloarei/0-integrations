# Ashby

Generated from [`src/catalogue/ashby.ts`](../../src/catalogue/ashby.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.ashbyhq.com/reference/authentication>
- Import: `import { ashby } from '0-integrations/catalogue/ashby'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.ashbyhq.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An API key from Admin \> Integrations \> API Credentials in Ashby, made by an Organization Admin (the Foundations, Plus, Legacy Plus and Enterprise plans), with read access to API Keys, Jobs, Candidates, Interviews and Organization, write access to Candidates, and "Allow access to non-offer private fields?" for private notes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.jobs.list(…)`

`POST /job.list` · [docs](<https://developers.ashbyhq.com/reference/joblist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | body | `string[]` | no | Draft, Open, Closed or Archived. |
| `limit` | body | `integer` | no | 100 at most. |

Yields `{ id: string; title?: string; status?: string; departmentId?: string; locationId?: string; defaultInterviewPlanId?: string; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.jobs.get(…)`

`POST /job.info` · [docs](<https://developers.ashbyhq.com/reference/jobinfo>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |

Returns `{ results: { id: string; title?: string; status?: string; departmentId?: string; locationId?: string; defaultInterviewPlanId?: string; createdAt?: string; updatedAt?: string } }`.

### `api.candidates.list(…)`

`POST /candidate.list` · [docs](<https://developers.ashbyhq.com/reference/candidatelist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no | 100 at most. |

Yields `{ id: string; name?: string; primaryEmailAddress?: { value?: string }; position?: string; company?: string; profileUrl?: string; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.candidates.get(…)`

`POST /candidate.info` · [docs](<https://developers.ashbyhq.com/reference/candidateinfo>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |

Returns `{ results: { id: string; name?: string; primaryEmailAddress?: { value?: string }; position?: string; company?: string; profileUrl?: string; createdAt?: string; updatedAt?: string } }`.

### `api.applications.list(…)`

`POST /application.list` · [docs](<https://developers.ashbyhq.com/reference/applicationlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `jobId` | body | `string` | no | Only the applications for this job. |
| `status` | body | `string` (`Hired`, `Archived`, `Active`, `Lead`) | no |  |
| `limit` | body | `integer` | no |  |

Yields `{ id: string; status?: string; candidate?: { id?: string; name?: string }; job?: { id?: string; title?: string }; currentInterviewStage?: { id?: string; title?: string }; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.interviewPlans.list(…)`

`POST /interviewPlan.list` · [docs](<https://developers.ashbyhq.com/reference/interviewplanlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no | 100 at most. |

Yields `{ id: string; title?: string; isArchived?: boolean; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.interviewStages.list(…)`

`POST /interviewStage.list` · [docs](<https://developers.ashbyhq.com/reference/interviewstagelist>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `interviewPlanId` | body | `string` | yes |

Returns `{ results: { id: string; title?: string; type?: string; interviewPlanId?: string; orderInInterviewPlan?: integer }[] }`.

### `api.users.list(…)`

`POST /user.list` · [docs](<https://developers.ashbyhq.com/reference/userlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no | 100 at most. |

Yields `{ id: string; firstName?: string; lastName?: string; email?: string; globalRole?: string; isEnabled?: boolean; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.notes.create(…)`

`POST /candidate.createNote` · [docs](<https://developers.ashbyhq.com/reference/candidatecreatenote>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `candidateId` | body | `string` | yes |
| `note` | body | `string` | yes |
| `isPrivate` | body | `true` | yes |
| `sendNotifications` | body | `false` | yes |

Returns `{ results: { id: string; createdAt?: string; isPrivate?: boolean; content?: string } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `ashby-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/ashby`.
