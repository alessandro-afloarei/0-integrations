# Asana

Generated from [`src/catalogue/asana.ts`](../../src/catalogue/asana.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `asana`, imported from `0-integrations/catalogue/asana`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.asana.com/docs/oauth
- Base URL: `https://app.asana.com/api/1.0`

## Sign-in

### OAuth 2

The person consents at `https://app.asana.com/-/oauth_authorize`; the code is exchanged at `https://app.asana.com/-/oauth_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Asana account: an app for other people connects with the OAuth 2 sign-in, as Asana requires. |

- Scopes asked: `users:read`, `tasks:read`, `tasks:write`, `projects:read`.
- Refresh: a grant with a refresh token is refreshed at `https://app.asana.com/-/oauth_token`.
- Revoke: RFC 7009 at `https://app.asana.com/-/oauth_revoke`, the refresh token.

```ts
import { asana } from '0-integrations/catalogue/asana';

// In integrations({ ... }):
entries: [asana],
oauth: { asana: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/asana; the person starts with a form posted to https://app.example.com/api/integrations/connect/asana.
const api = await app.open(asana, connectionId, owner);
const answer = await api?.tasks.list({ project: …, limit: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Asana account: an app for other people connects with the OAuth 2 sign-in, as Asana requires. |

```ts
import { asana } from '0-integrations/catalogue/asana';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(asana, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/asana.
const api = await app.open(asana, connectionId, owner);
const answer = await api?.tasks.list({ project: …, limit: … });
```

## Operations

A key ending in `?` may be missing or null.

### `tasks.list`

`GET /tasks` · [docs](https://developers.asana.com/reference/gettasks)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project` | query | a string | yes |  |
| `limit` | query | an integer | yes |  |

Returns an object with `data` (a list, each an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `tasks.get`

`GET /tasks/{task_gid}` · [docs](https://developers.asana.com/reference/gettask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_gid` | path | a string | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)), or null when it is not found.

### `tasks.create`

`POST /tasks` · [docs](https://developers.asana.com/reference/createtask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `name?` (a string), `notes?` (a string), `completed?` (a boolean), `projects?` (a list, each a string), `workspace?` (a string), `parent?` (a string) | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)).

### `tasks.update`

`PUT /tasks/{task_gid}` · [docs](https://developers.asana.com/reference/updatetask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_gid` | path | a string | yes |  |
| `data` | body | an object with `name?` (a string), `notes?` (a string), `completed?` (a boolean) | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)).

### `projects.list`

`GET /projects` · [docs](https://developers.asana.com/reference/getprojects)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | query | a string | no |  |
| `limit` | query | an integer | yes |  |

Returns an object with `data` (a list, each an object with `gid` (a string), `name?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.
