# Hubstaff

Generated from [`src/catalogue/hubstaff.ts`](../../src/catalogue/hubstaff.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `hubstaff`, imported from `0-integrations/catalogue/hubstaff`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.hubstaff.com/authentication/
- Base URL: `https://api.hubstaff.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Organization access token | the person, secret |  |  | For your own organization: Hubstaff's organization access tokens are for "organization-wide server-side automation", and its OAuth applications for "multi-tenant integrations". An organization access token (hsoat_…): an owner, manager or Manage-IT member creates it in the Hubstaff web app under Settings → Organization → API tokens and assigns it to a member. It acts as that member, with that member's role; the API needs an organization on an active plan. |

```ts
import { hubstaff } from '0-integrations/catalogue/hubstaff';

// In integrations({ ... }):
entries: [hubstaff],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/hubstaff.
const api = await app.open(hubstaff, connectionId, owner);
const answer = await api?.organizations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `organizations.list`

`GET /organizations` · [docs](https://developer.hubstaff.com/reference/organizations/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `organizations` (a list, each an object with `id` (an integer), `name` (a string), `status` (a string)).

Paged (`cursor`): a walk reads the records at `organizations`.

### `members.list`

`GET /organizations/{organization_id}/members` · [docs](https://developer.hubstaff.com/reference/members/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `search[email]` | query | a string | no |  |
| `search[name]` | query | a string | no |  |
| `include_removed` | query | a boolean | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `members` (a list, each an object with `user_id` (an integer), `membership_role` (a string), `membership_status` (a string), `created_at` (a string), `updated_at` (a string), `removed_at?` (a string)).

Paged (`cursor`): a walk reads the records at `members`.

### `projects.list`

`GET /organizations/{organization_id}/projects` · [docs](https://developer.hubstaff.com/reference/projects/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `projects` (a list, each an object with `id` (an integer), `name` (a string), `status` (a string), `type` (a string), `client_id?` (an integer), `billable` (a boolean), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `projects`.

### `clients.list`

`GET /organizations/{organization_id}/clients` · [docs](https://developer.hubstaff.com/reference/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `clients` (a list, each an object with `id` (an integer), `organization_id` (an integer), `name` (a string), `status` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `clients`.

### `timeOffRequests.list`

`GET /organizations/{organization_id}/time_off_requests` · [docs](https://developer.hubstaff.com/reference/time_off_requests/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `starts_at[start]` | query | a string | no | ISO 8601. |
| `starts_at[stop]` | query | a string | no | ISO 8601, exclusive. |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `time_off_requests` (a list, each an object with `id` (an integer), `user_id` (an integer), `time_off_policy_id` (an integer), `status` (a string), `all_day` (a boolean), `starts_at` (a string), `stops_at` (a string), `created_at` (a string)).

Paged (`cursor`): a walk reads the records at `time_off_requests`.

### `timeOffRequests.get`

`GET /time_off_requests/{time_off_request_id}` · [docs](https://developer.hubstaff.com/reference/time_off_requests/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `time_off_request_id` | path | an integer | yes |  |

Returns an object with `time_off_request` (an object with `id` (an integer), `user_id` (an integer), `time_off_policy_id` (an integer), `status` (a string), `all_day` (a boolean), `starts_at` (a string), `stops_at` (a string), `created_at` (a string)), or null when it is not found.

### `timeOffPolicies.list`

`GET /organizations/{organization_id}/time_off_policies` · [docs](https://developer.hubstaff.com/reference/time_off_policies/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `time_off_policies` (a list, each an object with `id` (an integer), `organization_id` (an integer), `name` (a string), `status` (a string), `requires_approval` (a boolean), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `time_off_policies`.

### `attendanceShifts.list`

`GET /organizations/{organization_id}/attendance_shifts` · [docs](https://developer.hubstaff.com/reference/attendance_shifts/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `date[start]` | query | a string | yes | A date (ISO 8601). |
| `date[stop]` | query | a string | yes | A date (ISO 8601), inclusive; at most 31 days on. |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `attendance_shifts` (a list, each an object with `id` (an integer), `user_id` (an integer), `attendance_schedule_id` (an integer), `date` (a string), `start_time` (a string), `duration` (an integer), `status` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `attendance_shifts`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hook-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/hubstaff` once `webhooks: { secrets: { hubstaff: secret } }` holds the secret.
