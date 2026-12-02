# Ashby

Generated from [`src/catalogue/ashby.ts`](../../src/catalogue/ashby.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.ashbyhq.com/reference/authentication>
- Id: `ashby`, imported from `0-integrations/catalogue/ashby`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.ashbyhq.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API key from Admin \> Integrations \> API Credentials in Ashby, made by an Organization Admin (the Foundations, Plus, Legacy Plus and Enterprise plans), with read access to API Keys, Jobs, Candidates, Interviews and Organization, write access to Candidates, and "Allow access to non-offer private fields?" for private notes. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.jobs.list(…)`

`POST /job.list` · [docs](<https://developers.ashbyhq.com/reference/joblist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | body | a list, each a string | no | Draft, Open, Closed or Archived. |
| `limit` | body | an integer | no | 100 at most. |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `departmentId?` (a string), `locationId?` (a string), `defaultInterviewPlanId?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.jobs.get(…)`

`POST /job.info` · [docs](<https://developers.ashbyhq.com/reference/jobinfo>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |

Returns an object with `results` (an object with `id` (a string), `title?` (a string), `status?` (a string), `departmentId?` (a string), `locationId?` (a string), `defaultInterviewPlanId?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.candidates.list(…)`

`POST /candidate.list` · [docs](<https://developers.ashbyhq.com/reference/candidatelist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 100 at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `primaryEmailAddress?` (an object with `value?` (a string)), `position?` (a string), `company?` (a string), `profileUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.candidates.get(…)`

`POST /candidate.info` · [docs](<https://developers.ashbyhq.com/reference/candidateinfo>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |

Returns an object with `results` (an object with `id` (a string), `name?` (a string), `primaryEmailAddress?` (an object with `value?` (a string)), `position?` (a string), `company?` (a string), `profileUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.applications.list(…)`

`POST /application.list` · [docs](<https://developers.ashbyhq.com/reference/applicationlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `jobId` | body | a string | no | Only the applications for this job. |
| `status` | body | a string, one of `Hired`, `Archived`, `Active`, `Lead` | no |  |
| `limit` | body | an integer | no |  |

Yields each record: an object with `id` (a string), `status?` (a string), `candidate?` (an object with `id?` (a string), `name?` (a string)), `job?` (an object with `id?` (a string), `title?` (a string)), `currentInterviewStage?` (an object with `id?` (a string), `title?` (a string)), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.interviewPlans.list(…)`

`POST /interviewPlan.list` · [docs](<https://developers.ashbyhq.com/reference/interviewplanlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 100 at most. |

Yields each record: an object with `id` (a string), `title?` (a string), `isArchived?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.interviewStages.list(…)`

`POST /interviewStage.list` · [docs](<https://developers.ashbyhq.com/reference/interviewstagelist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `interviewPlanId` | body | a string | yes |  |

Returns an object with `results` (a list, each an object with `id` (a string), `title?` (a string), `type?` (a string), `interviewPlanId?` (a string), `orderInInterviewPlan?` (an integer)).

### `api.users.list(…)`

`POST /user.list` · [docs](<https://developers.ashbyhq.com/reference/userlist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 100 at most. |

Yields each record: an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `globalRole?` (a string), `isEnabled?` (a boolean), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.notes.create(…)`

`POST /candidate.createNote` · [docs](<https://developers.ashbyhq.com/reference/candidatecreatenote>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidateId` | body | a string | yes |  |
| `note` | body | a string | yes |  |
| `isPrivate` | body | `true` | yes |  |
| `sendNotifications` | body | `false` | yes |  |

Returns an object with `results` (an object with `id` (a string), `createdAt?` (a string), `isPrivate?` (a boolean), `content?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `ashby-signature` header after `sha256=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/ashby`.
