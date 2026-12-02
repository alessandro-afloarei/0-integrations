# Greenhouse

Generated from [`src/catalogue/greenhouse.ts`](../../src/catalogue/greenhouse.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `greenhouse`, imported from `0-integrations/catalogue/greenhouse`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://harvestdocs.greenhouse.io/docs/authentication
- Base URL: `https://harvest.greenhouse.io/v3`

## Sign-in

### OAuth 2

The person consents at `https://auth.greenhouse.io/authorize`; the code is exchanged at `https://auth.greenhouse.io/token`.

Before consenting, the person reads: “Its list calls work only when a Site Admin authorizes it. It can also read candidates' postal addresses, home ones included, phone numbers and custom fields, and applications' answers and custom fields; custom fields can hold salaries and other compensation.”

- Scopes asked: `harvest:jobs:list`, `harvest:candidates:list`, `harvest:applications:list`, `harvest:job_interview_stages:list`, `harvest:users:list`, `harvest:notes:create`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.greenhouse.io/token`.
- Revoke: none declared.

```ts
import { greenhouse } from '0-integrations/catalogue/greenhouse';

// In integrations({ ... }):
entries: [greenhouse],
oauth: { greenhouse: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/greenhouse; the person starts with a form posted to https://app.example.com/api/integrations/connect/greenhouse.
const api = await app.open(greenhouse, connectionId, owner);
const answer = await api?.jobs.list();
```

### Token

What the person enters is posted to `https://auth.greenhouse.io/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | For your own Greenhouse account: API Credentials, Create new API credentials, Harvest V3 (OAuth), with the scopes harvest:jobs:list, harvest:candidates:list, harvest:applications:list, harvest:job_interview_stages:list, harvest:users:list, harvest:notes:create. |
| `userId` | User ID | the person |  |  | The numeric id of the Greenhouse user the token acts as, from that user's page URL. List calls need a Site Admin. |

```ts
import { greenhouse } from '0-integrations/catalogue/greenhouse';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(greenhouse, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId, userId } } to https://app.example.com/api/integrations/connect/greenhouse.
const api = await app.open(greenhouse, connectionId, owner);
const answer = await api?.jobs.list();
```

## Operations

A key ending in `?` may be missing or null.

### `jobs.list`

`GET /jobs` · [docs](https://harvestdocs.greenhouse.io/reference/get_v3-jobs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `open`, `draft`, `closed` | no |  |
| `per_page` | query | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `status?` (a string), `department_id?` (an integer), `opened_at?` (a string), `closed_at?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `candidates.list`

`GET /candidates` · [docs](https://harvestdocs.greenhouse.io/reference/get_v3-candidates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Matches any of the candidate's addresses, in any case. |
| `per_page` | query | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `title?` (a string), `email_addresses?` (a list, each an object with `value?` (a string), `type?` (a string)), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `applications.list`

`GET /applications` · [docs](https://harvestdocs.greenhouse.io/reference/get_v3-applications)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate_ids` | query | a string | no | Comma-separated candidate ids. |
| `job_ids` | query | a string | no | Comma-separated job ids. |
| `status` | query | a string, one of `rejected`, `hired`, `converted`, `in_process`, `active` | no |  |
| `per_page` | query | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `id` (an integer), `candidate_id?` (an integer), `job_id?` (an integer), `status?` (a string), `stage_name?` (a string), `prospect?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `jobInterviewStages.list`

`GET /job_interview_stages` · [docs](https://harvestdocs.greenhouse.io/reference/get_v3-job-interview-stages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `job_ids` | query | a string | no | Comma-separated job ids. |
| `per_page` | query | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `id` (an integer), `job_id?` (an integer), `name?` (a string), `sort_order?` (an integer), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `users.list`

`GET /users` · [docs](https://harvestdocs.greenhouse.io/reference/get_v3-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 100 by default, at most 500. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `first_name?` (a string), `last_name?` (a string), `primary_email?` (a string), `job_title?` (a string), `deactivated?` (a boolean), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `notes.create`

`POST /notes` · [docs](https://harvestdocs.greenhouse.io/reference/post_v3-notes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate_id` | body | an integer | yes |  |
| `body` | body | a string | yes |  |
| `note_type` | body | `NOTE` | yes |  |
| `visibility` | body | `private` | yes | Users with the "see private notes" permission. |
| `application_id` | body | an integer | no | Leave out for a note on the candidate alone. |

Returns an object with `id` (an integer), `candidate_id?` (an integer), `application_id?` (an integer), `type?` (a string), `visibility?` (a string), `user_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `signature` header after `sha256 `.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/greenhouse` once `webhooks: { secrets: { greenhouse: secret } }` holds the secret.
