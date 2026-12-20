# Hubstaff

Generated from [`src/catalogue/hubstaff.ts`](../../src/catalogue/hubstaff.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.hubstaff.com/authentication/>
- Import: `import { hubstaff } from '0-integrations/catalogue/hubstaff'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.hubstaff.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Organization access token | the user, secret | For your own organization: Hubstaff's organization access tokens are for "organization-wide server-side automation", and its OAuth applications for "multi-tenant integrations". An organization access token (hsoat\_…): an owner, manager or Manage-IT member creates it in the Hubstaff web app under Settings → Organization → API tokens and assigns it to a member. It acts as that member, with that member's role; the API needs an organization on an active plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.organizations.list(…)`

`GET /organizations` · [docs](<https://developer.hubstaff.com/reference/organizations/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; name: string; status: string }`.

Paged (`cursor`), read with `for await`.

### `api.members.list(…)`

`GET /organizations/{organization_id}/members` · [docs](<https://developer.hubstaff.com/reference/members/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `search[email]` | query | `string` | no |  |
| `search[name]` | query | `string` | no |  |
| `include_removed` | query | `boolean` | no |  |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ user_id: integer; membership_role: string; membership_status: string; created_at: string; updated_at: string; removed_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.projects.list(…)`

`GET /organizations/{organization_id}/projects` · [docs](<https://developer.hubstaff.com/reference/projects/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `status` | query | `string` (`active`, `archived`, `all`) | no |  |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; name: string; status: string; type: string; client_id?: integer; billable: boolean; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.clients.list(…)`

`GET /organizations/{organization_id}/clients` · [docs](<https://developer.hubstaff.com/reference/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `status` | query | `string` (`active`, `archived`, `all`) | no |  |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; organization_id: integer; name: string; status: string; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /organizations/{organization_id}/time_off_requests` · [docs](<https://developer.hubstaff.com/reference/time_off_requests/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `starts_at[start]` | query | `string` | no | ISO 8601. |
| `starts_at[stop]` | query | `string` | no | ISO 8601, exclusive. |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; user_id: integer; time_off_policy_id: integer; status: string; all_day: boolean; starts_at: string; stops_at: string; created_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.timeOffRequests.get(…)`

`GET /time_off_requests/{time_off_request_id}` · [docs](<https://developer.hubstaff.com/reference/time_off_requests/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `time_off_request_id` | path | `integer` | yes |

Returns `{ time_off_request: { id: integer; user_id: integer; time_off_policy_id: integer; status: string; all_day: boolean; starts_at: string; stops_at: string; created_at: string } }` (or `null` on 404).

### `api.timeOffPolicies.list(…)`

`GET /organizations/{organization_id}/time_off_policies` · [docs](<https://developer.hubstaff.com/reference/time_off_policies/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `status` | query | `string` (`active`, `archived`, `all`) | no |  |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; organization_id: integer; name: string; status: string; requires_approval: boolean; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.attendanceShifts.list(…)`

`GET /organizations/{organization_id}/attendance_shifts` · [docs](<https://developer.hubstaff.com/reference/attendance_shifts/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id` | path | `integer` | yes |  |
| `date[start]` | query | `string` | yes | A date (ISO 8601). |
| `date[stop]` | query | `string` | yes | A date (ISO 8601), inclusive; at most 31 days on. |
| `page_limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; user_id: integer; attendance_schedule_id: integer; date: string; start_time: string; duration: integer; status: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hook-signature`.

Webhook endpoint: `<baseUrl>/webhooks/hubstaff`.
