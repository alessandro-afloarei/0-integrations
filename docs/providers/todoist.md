# Todoist

Generated from [`src/catalogue/todoist.ts`](../../src/catalogue/todoist.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.todoist.com/api/v1/authorization.md>
- Import: `import { todoist } from '0-integrations/catalogue/todoist'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.todoist.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.todoist` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.todoist.com/oauth/authorize`; the code is exchanged at `https://api.todoist.com/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/todoist`.
- Scopes: `data:read_write` (all required).
- Refresh: `https://api.todoist.com/oauth/access_token`.
- Revoke: client-authenticated `POST https://api.todoist.com/api/v1/revoke` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(todoist, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own Todoist account, from your integrations settings: an app for other people connects with the OAuth 2 sign-in, as Todoist requires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tasks.list(…)`

`GET /tasks` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | query | `string` | no |
| `limit` | query | `integer` | no |

Yields `{ id: string; content: string; checked: boolean; project_id: string; parent_id?: string; added_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.tasks.get(…)`

`GET /tasks/{task_id}` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_id` | path | `string` | yes |

Returns `{ id: string; content: string; checked: boolean; project_id: string; parent_id?: string; added_at?: string; updated_at?: string }` (or `null` on 404).

### `api.tasks.create(…)`

`POST /tasks` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `content` | body | `string` | yes |
| `description` | body | `string` | no |
| `project_id` | body | `string` | no |
| `parent_id` | body | `string` | no |

Returns `{ id: string; content: string; checked: boolean; project_id: string; parent_id?: string; added_at?: string; updated_at?: string }`.

### `api.tasks.update(…)`

`POST /tasks/{task_id}` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_id` | path | `string` | yes |
| `content` | body | `string` | no |
| `description` | body | `string` | no |

Returns `{ id: string; content: string; checked: boolean; project_id: string; parent_id?: string; added_at?: string; updated_at?: string }`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developer.todoist.com/api/v1/projects.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ id: string; name: string; is_archived: boolean; parent_id?: string; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-todoist-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/todoist`.
