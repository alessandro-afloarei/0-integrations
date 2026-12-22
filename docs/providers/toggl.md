# Toggl Track

Generated from [`src/catalogue/toggl.ts`](../../src/catalogue/toggl.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://engineering.toggl.com/docs/track/authentication/>
- Import: `import { toggl } from '0-integrations/catalogue/toggl'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.track.toggl.com/api/v9`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiToken}` and password `api_token`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | Your personal Toggl Track API token. It acts as you in every workspace you belong to; requests about your own user are limited to 30 an hour. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.workspaces.list(…)`

`GET /me/workspaces` · [docs](<https://engineering.toggl.com/docs/track/api/me/>)

Returns `{ id: integer; name?: string; organization_id?: integer; role?: string }[]`.

### `api.users.list(…)`

`GET /workspaces/{workspaceId}/users` · [docs](<https://engineering.toggl.com/docs/track/api/workspaces/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspaceId` | path | `integer` | yes |
| `exclude_deleted` | query | `boolean` | no |

Returns `{ id: integer; fullname?: string; email?: string; role?: string; is_active?: boolean; inactive?: boolean }[]`.

### `api.projects.list(…)`

`GET /workspaces/{workspaceId}/projects` · [docs](<https://engineering.toggl.com/docs/track/api/projects/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `integer` | yes |  |
| `active` | query | `string` | no | true, false, or both. |
| `name` | query | `string` | no | The Swagger file marks it required; the guide lists projects without it. |
| `search` | query | `string` | no | The Swagger file marks it required; the guide lists projects without it. |
| `page` | query | `integer` | no | The Swagger file marks it required; the guide lists projects without it. |
| `per_page` | query | `integer` | no | 151 by default, at most 200. |

Returns `{ id: integer; name?: string; client_id?: integer; active?: boolean; is_private?: boolean; workspace_id?: integer; created_at?: string; at?: string }[]`.

### `api.clients.list(…)`

`GET /workspaces/{workspaceId}/clients` · [docs](<https://engineering.toggl.com/docs/track/api/clients/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `integer` | yes |  |
| `status` | query | `string` (`active`, `archived`, `both`) | no | Active clients only when left out. |
| `name` | query | `string` | no |  |

Returns `{ id: integer; name?: string; archived?: boolean; wid?: integer; at?: string }[]`.

### `api.timeEntries.list(…)`

`GET /me/time_entries` · [docs](<https://engineering.toggl.com/docs/track/api/time_entries/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | `string` | no | YYYY-MM-DD or RFC 3339; with end\_date. |
| `end_date` | query | `string` | no | YYYY-MM-DD or RFC 3339; with start\_date. |
| `since` | query | `integer` | no | A UNIX timestamp: entries modified since, deleted ones included. |
| `before` | query | `string` | no | YYYY-MM-DD or RFC 3339. |

Returns `{ id: integer; description?: string; start?: string; stop?: string; duration?: integer; project_id?: integer; user_id?: integer; workspace_id?: integer }[]`.

### `api.timeEntries.get(…)`

`GET /me/time_entries/{time_entry_id}` · [docs](<https://engineering.toggl.com/docs/track/api/time_entries/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `time_entry_id` | path | `integer` | yes |

Returns `{ id: integer; description?: string; start?: string; stop?: string; duration?: integer; project_id?: integer; user_id?: integer; workspace_id?: integer }`.

### `api.timeEntries.create(…)`

`POST /workspaces/{workspaceId}/time_entries` · [docs](<https://engineering.toggl.com/docs/track/api/time_entries/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | `integer` | yes |  |
| `workspace_id` | body | `integer` | yes | The same workspace id. |
| `created_with` | body | `string` | yes | The service or application that creates it. |
| `start` | body | `string` | yes | In UTC: 2006-01-02T15:04:05Z. |
| `description` | body | `string` | no |  |
| `duration` | body | `integer` | no | Seconds; negative (-1) for a running entry. |
| `stop` | body | `string` | no | In UTC; may be left out for a running entry or one given a duration. |
| `billable` | body | `boolean` | no |  |
| `project_id` | body | `integer` | no |  |
| `task_id` | body | `integer` | no |  |
| `tag_ids` | body | `integer[]` | no |  |

Returns `{ id: integer; description?: string; start?: string; stop?: string; duration?: integer; project_id?: integer; user_id?: integer; workspace_id?: integer }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-webhook-signature-256` after `sha256=`.
Timestamp in body `timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/toggl`.
