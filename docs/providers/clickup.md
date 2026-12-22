# ClickUp

Generated from [`src/catalogue/clickup.ts`](../../src/catalogue/clickup.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.clickup.com/docs/authentication>
- Import: `import { clickup } from '0-integrations/catalogue/clickup'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.clickup.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.clickup` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.clickup.com/api`; the code is exchanged at `https://api.clickup.com/api/v2/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/clickup`.
- Scopes: none.
- Refresh: `https://api.clickup.com/api/v2/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(clickup, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal API token | the user, secret | For your own ClickUp account: an app for other people connects with the OAuth 2 sign-in, as ClickUp requires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tasks.list(…)`

`GET /list/{list_id}/task` · [docs](<https://developer.clickup.com/reference/gettasks>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `list_id` | path | `number` | yes |
| `subtasks` | query | `boolean` | no |
| `include_closed` | query | `boolean` | no |

Yields `{ id: string; name?: string; status?: { status?: string }; url?: string; date_created?: string; date_updated?: string; parent?: string; list?: { id?: string } }`.

Paged (`page`), read with `for await`.

### `api.tasks.get(…)`

`GET /task/{task_id}` · [docs](<https://developer.clickup.com/reference/gettask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_id` | path | `string` | yes |

Returns `{ id: string; name?: string; status?: { status?: string }; url?: string; date_created?: string; date_updated?: string; parent?: string; list?: { id?: string } }`.

### `api.tasks.create(…)`

`POST /list/{list_id}/task` · [docs](<https://developer.clickup.com/reference/createtask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `list_id` | path | `number` | yes |
| `name` | body | `string` | yes |
| `status` | body | `string` | no |
| `parent` | body | `string` or `null` | no |

Returns `{ id: string; name?: string; status?: { status?: string }; url?: string; date_created?: string; date_updated?: string; parent?: string; list?: { id?: string } }`.

### `api.tasks.update(…)`

`PUT /task/{task_id}` · [docs](<https://developer.clickup.com/reference/updatetask>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `task_id` | path | `string` | yes |
| `name` | body | `string` | no |
| `status` | body | `string` | no |
| `parent` | body | `string` | no |

Returns `{ id: string; name?: string; status?: { status?: string }; url?: string; date_created?: string; date_updated?: string; parent?: string; list?: { id?: string } }`.

### `api.lists.list(…)`

`GET /folder/{folder_id}/list` · [docs](<https://developer.clickup.com/reference/getlists>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `folder_id` | path | `number` | yes |

Returns `{ lists: { id: string; name: string; status: unknown; folder: { id: string } }[] }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-signature`.

Webhook endpoint: `<baseUrl>/webhooks/clickup`.
