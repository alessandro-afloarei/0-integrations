# Hubstaff

Generated from [`src/catalogue/hubstaff.ts`](../../src/catalogue/hubstaff.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.hubstaff.com/authentication/>
- Id: `hubstaff`, imported from `0-integrations/catalogue/hubstaff`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.hubstaff.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Organization access token | the person, secret |  |  | For your own organization: Hubstaff's organization access tokens are for "organization-wide server-side automation", and its OAuth applications for "multi-tenant integrations". An organization access token (hsoat\_…): an owner, manager or Manage-IT member creates it in the Hubstaff web app under Settings → Organization → API tokens and assigns it to a member. It acts as that member, with that member's role; the API needs an organization on an active plan. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.organizations.list(…)`

`GET /organizations` · [docs](<https://developer.hubstaff.com/reference/organizations/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `name` (a string), `status` (a string).

Paged (`cursor`), read with `for await`.

### `api.members.list(…)`

`GET /organizations/{organization_id}/members` · [docs](<https://developer.hubstaff.com/reference/members/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `search[email]` | query | a string | no |  |
| `search[name]` | query | a string | no |  |
| `include_removed` | query | a boolean | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `user_id` (an integer), `membership_role` (a string), `membership_status` (a string), `created_at` (a string), `updated_at` (a string), `removed_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.projects.list(…)`

`GET /organizations/{organization_id}/projects` · [docs](<https://developer.hubstaff.com/reference/projects/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `name` (a string), `status` (a string), `type` (a string), `client_id?` (an integer), `billable` (a boolean), `created_at` (a string), `updated_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.clients.list(…)`

`GET /organizations/{organization_id}/clients` · [docs](<https://developer.hubstaff.com/reference/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `organization_id` (an integer), `name` (a string), `status` (a string), `created_at` (a string), `updated_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /organizations/{organization_id}/time_off_requests` · [docs](<https://developer.hubstaff.com/reference/time_off_requests/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `starts_at[start]` | query | a string | no | ISO 8601. |
| `starts_at[stop]` | query | a string | no | ISO 8601, exclusive. |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `user_id` (an integer), `time_off_policy_id` (an integer), `status` (a string), `all_day` (a boolean), `starts_at` (a string), `stops_at` (a string), `created_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.timeOffRequests.get(…)`

`GET /time_off_requests/{time_off_request_id}` · [docs](<https://developer.hubstaff.com/reference/time_off_requests/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `time_off_request_id` | path | an integer | yes |  |

Returns an object with `time_off_request` (an object with `id` (an integer), `user_id` (an integer), `time_off_policy_id` (an integer), `status` (a string), `all_day` (a boolean), `starts_at` (a string), `stops_at` (a string), `created_at` (a string)), or `null` when it is not found.

### `api.timeOffPolicies.list(…)`

`GET /organizations/{organization_id}/time_off_policies` · [docs](<https://developer.hubstaff.com/reference/time_off_policies/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `all` | no |  |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `organization_id` (an integer), `name` (a string), `status` (a string), `requires_approval` (a boolean), `created_at` (a string), `updated_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.attendanceShifts.list(…)`

`GET /organizations/{organization_id}/attendance_shifts` · [docs](<https://developer.hubstaff.com/reference/attendance_shifts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | an integer | yes |  |
| `date[start]` | query | a string | yes | A date (ISO 8601). |
| `date[stop]` | query | a string | yes | A date (ISO 8601), inclusive; at most 31 days on. |
| `page_limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `user_id` (an integer), `attendance_schedule_id` (an integer), `date` (a string), `start_time` (a string), `duration` (an integer), `status` (a string), `updated_at` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hook-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/hubstaff`.
