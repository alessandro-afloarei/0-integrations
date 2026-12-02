# Todoist

Generated from [`src/catalogue/todoist.ts`](../../src/catalogue/todoist.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `todoist`, imported from `0-integrations/catalogue/todoist`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.todoist.com/api/v1/authorization.md
- Base URL: `https://api.todoist.com/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://app.todoist.com/oauth/authorize`; the code is exchanged at `https://api.todoist.com/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own Todoist account, from your integrations settings: an app for other people connects with the OAuth 2 sign-in, as Todoist requires. |

- Scopes asked: `data:read_write`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://api.todoist.com/oauth/access_token`.
- Revoke: none declared.

```ts
import { todoist } from '0-integrations/catalogue/todoist';

// In integrations({ ... }):
entries: [todoist],
oauth: { todoist: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/todoist; the person starts with a form posted to https://app.example.com/api/integrations/connect/todoist.
const api = await app.open(todoist, connectionId, owner);
const answer = await api?.tasks.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own Todoist account, from your integrations settings: an app for other people connects with the OAuth 2 sign-in, as Todoist requires. |

```ts
import { todoist } from '0-integrations/catalogue/todoist';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(todoist, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/todoist.
const api = await app.open(todoist, connectionId, owner);
const answer = await api?.tasks.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tasks.list`

`GET /tasks` · [docs](https://developer.todoist.com/api/v1/tasks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | query | a string | no |  |
| `limit` | query | an integer | no |  |

Returns an object with `results` (a list, each an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

### `tasks.get`

`GET /tasks/{task_id}` · [docs](https://developer.todoist.com/api/v1/tasks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `tasks.create`

`POST /tasks` · [docs](https://developer.todoist.com/api/v1/tasks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `content` | body | a string | yes |  |
| `description` | body | a string | no |  |
| `project_id` | body | a string | no |  |
| `parent_id` | body | a string | no |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string).

### `tasks.update`

`POST /tasks/{task_id}` · [docs](https://developer.todoist.com/api/v1/tasks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |
| `content` | body | a string | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (a string), `content` (a string), `checked` (a boolean), `project_id` (a string), `parent_id?` (a string), `added_at?` (a string), `updated_at?` (a string).

### `projects.list`

`GET /projects` · [docs](https://developer.todoist.com/api/v1/projects.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns an object with `results` (a list, each an object with `id` (a string), `name` (a string), `is_archived` (a boolean), `parent_id?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-todoist-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/todoist` once `webhooks: { secrets: { todoist: secret } }` holds the secret.
