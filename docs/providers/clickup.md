# ClickUp

Generated from [`src/catalogue/clickup.ts`](../../src/catalogue/clickup.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `clickup`, imported from `0-integrations/catalogue/clickup`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.clickup.com/docs/authentication
- Base URL: `https://api.clickup.com/api/v2`

## Sign-in

### OAuth 2

The person consents at `https://app.clickup.com/api`; the code is exchanged at `https://api.clickup.com/api/v2/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own ClickUp account: an app for other people connects with the OAuth 2 sign-in, as ClickUp requires. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.clickup.com/api/v2/oauth/token`.
- Revoke: none declared.

```ts
import { clickup } from '0-integrations/catalogue/clickup';

// In integrations({ ... }):
entries: [clickup],
oauth: { clickup: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/clickup; the person starts with a form posted to https://app.example.com/api/integrations/connect/clickup.
const api = await app.open(clickup, connectionId, owner);
const answer = await api?.tasks.list({ list_id: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own ClickUp account: an app for other people connects with the OAuth 2 sign-in, as ClickUp requires. |

```ts
import { clickup } from '0-integrations/catalogue/clickup';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(clickup, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/clickup.
const api = await app.open(clickup, connectionId, owner);
const answer = await api?.tasks.list({ list_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `tasks.list`

`GET /list/{list_id}/task` · [docs](https://developer.clickup.com/reference/gettasks)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a number | yes |  |
| `subtasks` | query | a boolean | no |  |
| `include_closed` | query | a boolean | no |  |

Returns an object with `tasks` (a list, each an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string))).

Paged (`page`): a walk reads the records at `tasks`.

### `tasks.get`

`GET /task/{task_id}` · [docs](https://developer.clickup.com/reference/gettask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `tasks.create`

`POST /list/{list_id}/task` · [docs](https://developer.clickup.com/reference/createtask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a number | yes |  |
| `name` | body | a string | yes |  |
| `status` | body | a string | no |  |
| `parent` | body | a string, or null | no |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `tasks.update`

`PUT /task/{task_id}` · [docs](https://developer.clickup.com/reference/updatetask)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `task_id` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `status` | body | a string | no |  |
| `parent` | body | a string | no |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (an object with `status?` (a string)), `url?` (a string), `date_created?` (a string), `date_updated?` (a string), `parent?` (a string), `list?` (an object with `id?` (a string)).

### `lists.list`

`GET /folder/{folder_id}/list` · [docs](https://developer.clickup.com/reference/getlists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | a number | yes |  |

Returns an object with `lists` (a list, each an object with `id` (a string), `name` (a string), `status` (any JSON value), `folder` (an object with `id` (a string))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/clickup` once `webhooks: { secrets: { clickup: secret } }` holds the secret.
