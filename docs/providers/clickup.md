# ClickUp

Generated from [`src/catalogue/clickup.ts`](../../src/catalogue/clickup.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.clickup.com/docs/authentication>
- Id: `clickup`, imported from `0-integrations/catalogue/clickup`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.clickup.com/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.clickup` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.clickup.com/api`; the code is exchanged at `https://api.clickup.com/api/v2/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/clickup`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.clickup.com/api/v2/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(clickup, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own ClickUp account: an app for other people connects with the OAuth 2 sign-in, as ClickUp requires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tasks.list(…)`

`GET /list/{list_id}/task` · [docs](<https://developer.clickup.com/reference/gettasks>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a number | yes |  |
| `subtasks` | query | a boolean | no |  |
| `include_closed` | query | a boolean | no |  |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

Paged (`page`), read with `for await`.

### `api.tasks.get(…)`

`GET /task/{task_id}` · [docs](<https://developer.clickup.com/reference/gettask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `api.tasks.create(…)`

`POST /list/{list_id}/task` · [docs](<https://developer.clickup.com/reference/createtask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a number | yes |  |
| `name` | body | a string | yes |  |
| `status` | body | a string | no |  |
| `parent` | body | a string, or null | no |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `api.tasks.update(…)`

`PUT /task/{task_id}` · [docs](<https://developer.clickup.com/reference/updatetask>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `status` | body | a string | no |  |
| `parent` | body | a string | no |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `api.lists.list(…)`

`GET /folder/{folder_id}/list` · [docs](<https://developer.clickup.com/reference/getlists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | a number | yes |  |

Returns an object with `lists` (a list, each an object with `id` (a string), `name` (a string), `status` (any JSON value), `folder` (an object with `id` (a string))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/clickup`.
