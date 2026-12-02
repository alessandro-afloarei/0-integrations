# Toggl Track

Generated from [`src/catalogue/toggl.ts`](../../src/catalogue/toggl.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `toggl`, imported from `0-integrations/catalogue/toggl`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://engineering.toggl.com/docs/track/authentication/
- Base URL: `https://api.track.toggl.com/api/v9`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | Your personal Toggl Track API token. It acts as you in every workspace you belong to; requests about your own user are limited to 30 an hour. |

```ts
import { toggl } from '0-integrations/catalogue/toggl';

// In integrations({ ... }):
entries: [toggl],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/toggl.
const api = await app.open(toggl, connectionId, owner);
const answer = await api?.workspaces.list();
```

## Operations

A key ending in `?` may be missing or null.

### `workspaces.list`

`GET /me/workspaces` · [docs](https://engineering.toggl.com/docs/track/api/me/)

Returns a list, each an object with `id` (an integer), `name?` (a string), `organization_id?` (an integer), `role?` (a string).

### `users.list`

`GET /workspaces/{workspaceId}/users` · [docs](https://engineering.toggl.com/docs/track/api/workspaces/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | an integer | yes |  |
| `exclude_deleted` | query | a boolean | no |  |

Returns a list, each an object with `id` (an integer), `fullname?` (a string), `email?` (a string), `role?` (a string), `is_active?` (a boolean), `inactive?` (a boolean).

### `projects.list`

`GET /workspaces/{workspaceId}/projects` · [docs](https://engineering.toggl.com/docs/track/api/projects/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | an integer | yes |  |
| `active` | query | a string | no | true, false, or both. |
| `name` | query | a string | no | The Swagger file marks it required; the guide lists projects without it. |
| `search` | query | a string | no | The Swagger file marks it required; the guide lists projects without it. |
| `page` | query | an integer | no | The Swagger file marks it required; the guide lists projects without it. |
| `per_page` | query | an integer | no | 151 by default, at most 200. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `client_id?` (an integer), `active?` (a boolean), `is_private?` (a boolean), `workspace_id?` (an integer), `created_at?` (a string), `at?` (a string).

### `clients.list`

`GET /workspaces/{workspaceId}/clients` · [docs](https://engineering.toggl.com/docs/track/api/clients/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | an integer | yes |  |
| `status` | query | a string, one of `active`, `archived`, `both` | no | Active clients only when left out. |
| `name` | query | a string | no |  |

Returns a list, each an object with `id` (an integer), `name?` (a string), `archived?` (a boolean), `wid?` (an integer), `at?` (a string).

### `timeEntries.list`

`GET /me/time_entries` · [docs](https://engineering.toggl.com/docs/track/api/time_entries/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | a string | no | YYYY-MM-DD or RFC 3339; with end_date. |
| `end_date` | query | a string | no | YYYY-MM-DD or RFC 3339; with start_date. |
| `since` | query | an integer | no | A UNIX timestamp: entries modified since, deleted ones included. |
| `before` | query | a string | no | YYYY-MM-DD or RFC 3339. |

Returns a list, each an object with `id` (an integer), `description?` (a string), `start?` (a string), `stop?` (a string), `duration?` (an integer), `project_id?` (an integer), `user_id?` (an integer), `workspace_id?` (an integer).

### `timeEntries.get`

`GET /me/time_entries/{time_entry_id}` · [docs](https://engineering.toggl.com/docs/track/api/time_entries/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `time_entry_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `description?` (a string), `start?` (a string), `stop?` (a string), `duration?` (an integer), `project_id?` (an integer), `user_id?` (an integer), `workspace_id?` (an integer).

### `timeEntries.create`

`POST /workspaces/{workspaceId}/time_entries` · [docs](https://engineering.toggl.com/docs/track/api/time_entries/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspaceId` | path | an integer | yes |  |
| `workspace_id` | body | an integer | yes | The same workspace id. |
| `created_with` | body | a string | yes | The service or application that creates it. |
| `start` | body | a string | yes | In UTC: 2006-01-02T15:04:05Z. |
| `description` | body | a string | no |  |
| `duration` | body | an integer | no | Seconds; negative (-1) for a running entry. |
| `stop` | body | a string | no | In UTC; may be left out for a running entry or one given a duration. |
| `billable` | body | a boolean | no |  |
| `project_id` | body | an integer | no |  |
| `task_id` | body | an integer | no |  |
| `tag_ids` | body | a list, each an integer | no |  |

Returns an object with `id` (an integer), `description?` (a string), `start?` (a string), `stop?` (a string), `duration?` (an integer), `project_id?` (an integer), `user_id?` (an integer), `workspace_id?` (an integer).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-webhook-signature-256` header after `sha256=`.
The timestamp, in the body's `timestamp`, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/toggl` once `webhooks: { secrets: { toggl: secret } }` holds the secret.
