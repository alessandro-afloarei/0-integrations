# SmartRecruiters

Generated from [`src/catalogue/smartrecruiters.ts`](../../src/catalogue/smartrecruiters.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `smartrecruiters`, imported from `0-integrations/catalogue/smartrecruiters`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.smartrecruiters.com/docs/authentication
- Base URL: `https://api.smartrecruiters.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own SmartRecruiters organization: an API key an administrator makes in Credential Manager (New Credential, API Key). It reaches all of the organization's data. |

```ts
import { smartrecruiters } from '0-integrations/catalogue/smartrecruiters';

// In integrations({ ... }):
entries: [smartrecruiters],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/smartrecruiters.
const api = await app.open(smartrecruiters, connectionId, owner);
const answer = await api?.candidates.list();
```

### Token

What the person enters is posted to `https://api.smartrecruiters.com/identity/oauth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | For your own organization: an OAuth client ID from Credential Manager, with a System role and the scopes candidates_read, jobs_read, users_read, configuration_read and user_me_read (users and configuration need an Admin role). |

```ts
import { smartrecruiters } from '0-integrations/catalogue/smartrecruiters';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(smartrecruiters, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/smartrecruiters.
const api = await app.open(smartrecruiters, connectionId, owner);
const answer = await api?.candidates.list();
```

## Operations

A key ending in `?` may be missing or null.

### `candidates.list`

`GET /candidates` · [docs](https://developers.smartrecruiters.com/reference/candidatesall-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | Keyword search. |
| `jobId` | query | a string | no | Candidates who applied for this job. |
| `status` | query | a string, one of `LEAD`, `NEW`, `IN_REVIEW`, `INTERVIEW`, `OFFERED`, `HIRED`, `REJECTED`, `WITHDRAWN`, `TRANSFERRED` | no |  |
| `limit` | query | an integer | no | 10 by default (100 for users), at most 100. |

Returns an object with `content` (a list, each an object with `id` (a string), `internal?` (a boolean), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `createdOn?` (a string), `updatedOn?` (a string), `primaryAssignment?` (an object with `status?` (a string), `job?` (an object with `id?` (a string)))).

Paged (`linkHeader`): a walk reads the records at `content`.

### `candidates.get`

`GET /candidates/{id}` · [docs](https://developers.smartrecruiters.com/reference/candidatesget-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `internal?` (a boolean), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `createdOn?` (a string), `updatedOn?` (a string), `primaryAssignment?` (an object with `status?` (a string), `job?` (an object with `id?` (a string))), or null when it is not found.

### `jobs.list`

`GET /jobs` · [docs](https://developers.smartrecruiters.com/reference/jobsall-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `job_id` | yes | The order the next pages need. |
| `q` | query | a string | no | Full-text search on the job title. |
| `statuses` | query | a string, one of `CREATED`, `SOURCING`, `FILLED`, `INTERVIEW`, `OFFER`, `CANCELLED`, `ON_HOLD` | no |  |
| `limit` | query | an integer | no | 10 by default (100 for users), at most 100. |

Returns an object with `content` (a list, each an object with `id` (a string), `title?` (a string), `refNumber?` (a string), `status?` (a string), `postingStatus?` (a string), `department?` (an object with `id?` (a string), `label?` (a string)), `createdOn?` (a string), `updatedOn?` (a string)).

Paged (`cursor`): a walk reads the records at `content`.

### `jobs.get`

`GET /jobs/{jobId}` · [docs](https://developers.smartrecruiters.com/reference/jobsget-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `jobId` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `refNumber?` (a string), `status?` (a string), `postingStatus?` (a string), `department?` (an object with `id?` (a string), `label?` (a string)), `createdOn?` (a string), `updatedOn?` (a string), or null when it is not found.

### `hiringProcesses.list`

`GET /configuration/hiring-processes` · [docs](https://developers.smartrecruiters.com/reference/configurationhiring-processall-1)

Returns an object with `content` (a list, each an object with `id` (a string), `name?` (a string), `active?` (a boolean)).

### `users.list`

`GET /user-api/v201804/users` · [docs](https://developers.smartrecruiters.com/reference/usersall-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | Search on first name, last name and email. |
| `limit` | query | an integer | no | 10 by default (100 for users), at most 100. |

Returns an object with `content` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `active?` (a boolean), `systemRole?` (an object with `id?` (a string)), `updatedOn?` (a string)).

Paged (`cursor`): a walk reads the records at `content`.

## Webhook

The `x-token` header is the secret itself.
Each delivery is deduped on the `event-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/smartrecruiters` once `webhooks: { secrets: { smartrecruiters: secret } }` holds the secret.
