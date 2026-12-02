# Asana

Generated from [`src/catalogue/asana.ts`](../../src/catalogue/asana.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.asana.com/docs/oauth>
- Id: `asana`, imported from `0-integrations/catalogue/asana`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.asana.com/api/1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.asana` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.asana.com/-/oauth_authorize`; the code is exchanged at `https://app.asana.com/-/oauth_token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/asana`.
- Scopes asked: `users:read`, `tasks:read`, `tasks:write`, `projects:read`.
- Refresh: a grant with a refresh token is refreshed at `https://app.asana.com/-/oauth_token`.
- Revoke: RFC 7009 at `https://app.asana.com/-/oauth_revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(asana, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Asana account: an app for other people connects with the OAuth 2 sign-in, as Asana requires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tasks.list(…)`

`GET /tasks` · [docs](<https://developers.asana.com/reference/gettasks>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project` | query | a string | yes |  |
| `limit` | query | an integer | yes |  |

Yields each record: an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.tasks.get(…)`

`GET /tasks/{task_gid}` · [docs](<https://developers.asana.com/reference/gettask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_gid` | path | a string | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)), or `null` when it is not found.

### `api.tasks.create(…)`

`POST /tasks` · [docs](<https://developers.asana.com/reference/createtask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `name?` (a string), `notes?` (a string), `completed?` (a boolean), `projects?` (a list, each a string), `workspace?` (a string), `parent?` (a string) | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)).

### `api.tasks.update(…)`

`PUT /tasks/{task_gid}` · [docs](<https://developers.asana.com/reference/updatetask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_gid` | path | a string | yes |  |
| `data` | body | an object with `name?` (a string), `notes?` (a string), `completed?` (a boolean) | yes |  |

Returns an object with `data` (an object with `gid` (a string), `name?` (a string), `completed?` (a boolean), `parent?` (an object with `gid?` (a string)), `permalink_url?` (a string), `created_at?` (a string), `modified_at?` (a string)).

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developers.asana.com/reference/getprojects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | query | a string | no |  |
| `limit` | query | an integer | yes |  |

Yields each record: an object with `gid` (a string), `name?` (a string).

Paged (`cursor`), read with `for await`.
