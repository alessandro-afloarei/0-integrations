# Todoist

Generated from [`src/catalogue/todoist.ts`](../../src/catalogue/todoist.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.todoist.com/api/v1/authorization.md>
- Id: `todoist`, imported from `0-integrations/catalogue/todoist`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.todoist.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.todoist` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.todoist.com/oauth/authorize`; the code is exchanged at `https://api.todoist.com/oauth/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/todoist`.
- Scopes asked: `data:read_write`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://api.todoist.com/oauth/access_token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.todoist.com/api/v1/revoke`, with the access token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(todoist, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own Todoist account, from your integrations settings: an app for other people connects with the OAuth 2 sign-in, as Todoist requires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tasks.list(…)`

`GET /tasks` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | query | a string | no |  |
| `limit` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.tasks.get(…)`

`GET /tasks/{task_id}` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.tasks.create(…)`

`POST /tasks` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `content` | body | a string | yes |  |
| `description` | body | a string | no |  |
| `project_id` | body | a string | no |  |
| `parent_id` | body | a string | no |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string).

### `api.tasks.update(…)`

`POST /tasks/{task_id}` · [docs](<https://developer.todoist.com/api/v1/tasks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |
| `content` | body | a string | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string).

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developer.todoist.com/api/v1/projects.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `name` (a string), `is_archived` (a boolean), `parent_id?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-todoist-hmac-sha256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/todoist`.
