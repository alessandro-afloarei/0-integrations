# Asana

Generated from [`src/catalogue/asana.ts`](../../src/catalogue/asana.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.asana.com/docs/oauth>
- Import: `import { asana } from '0-integrations/catalogue/asana'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.asana.com/api/1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.asana` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.asana.com/-/oauth_authorize`; the code is exchanged at `https://app.asana.com/-/oauth_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/asana`.
- Scopes: `users:read`, `tasks:read`, `tasks:write`, `projects:read`.
- Refresh: `https://app.asana.com/-/oauth_token`.
- Revoke: RFC 7009 at `https://app.asana.com/-/oauth_revoke`, sending refresh token.

### Key

Use `signInWith(asana, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own Asana account: an app for other people connects with the OAuth 2 sign-in, as Asana requires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tasks.list(…)`

`GET /tasks` · [docs](<https://developers.asana.com/reference/gettasks>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project` | query | `string` | yes |  |
| `modified_since` | query | `string` | no | ISO 8601, as 2012-02-22T02:06:58.158Z: only tasks modified since. Adding a story or a task to a project counts, a change to a subtask does not. |
| `limit` | query | `integer` | yes |  |

Yields `{ gid: string; name?: string; completed?: boolean; parent?: { gid?: string }; permalink_url?: string; created_at?: string; modified_at?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `modified_since`.

### `api.tasks.get(…)`

`GET /tasks/{task_gid}` · [docs](<https://developers.asana.com/reference/gettask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_gid` | path | `string` | yes |

Returns `{ data: { gid: string; name?: string; completed?: boolean; parent?: { gid?: string }; permalink_url?: string; created_at?: string; modified_at?: string } }` (or `null` on 404).

### `api.tasks.create(…)`

`POST /tasks` · [docs](<https://developers.asana.com/reference/createtask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `data` | body | `{ name?: string; notes?: string; completed?: boolean; projects?: string[]; workspace?: string; parent?: string }` | yes |

Returns `{ data: { gid: string; name?: string; completed?: boolean; parent?: { gid?: string }; permalink_url?: string; created_at?: string; modified_at?: string } }`.

### `api.tasks.update(…)`

`PUT /tasks/{task_gid}` · [docs](<https://developers.asana.com/reference/updatetask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_gid` | path | `string` | yes |
| `data` | body | `{ name?: string; notes?: string; completed?: boolean }` | yes |

Returns `{ data: { gid: string; name?: string; completed?: boolean; parent?: { gid?: string }; permalink_url?: string; created_at?: string; modified_at?: string } }`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developers.asana.com/reference/getprojects>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | query | `string` | no |
| `limit` | query | `integer` | yes |

Yields `{ gid: string; name?: string }`.

Paged (`cursor`), read with `for await`.
