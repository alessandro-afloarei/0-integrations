# Mattermost

Generated from [`src/catalogue/mattermost.ts`](../../src/catalogue/mattermost.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mattermost`, imported from `0-integrations/catalogue/mattermost`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.mattermost.com/api/reference/mattermost-api
- Base URL: `https://{host}/api/v4`

## Sign-in

### OAuth 2

The person consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Mattermost host | the person |  |  | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |
| `accessToken` | Personal access token | the person, secret |  |  | A System Admin enables them under System Console, then Integrations, then Integration Management; by default only System Admins can create one. It does not expire. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth/access_token`.
- Revoke: none declared.

```ts
import { mattermost } from '0-integrations/catalogue/mattermost';

// In integrations({ ... }):
entries: [mattermost],
oauth: { mattermost: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/mattermost; the person starts with a form posted to https://app.example.com/api/integrations/connect/mattermost.
const api = await app.open(mattermost, connectionId, owner);
const answer = await api?.channels.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Mattermost host | the person |  |  | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |
| `accessToken` | Personal access token | the person, secret |  |  | A System Admin enables them under System Console, then Integrations, then Integration Management; by default only System Admins can create one. It does not expire. |

```ts
import { mattermost } from '0-integrations/catalogue/mattermost';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(mattermost, 'key')],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/mattermost.
const api = await app.open(mattermost, connectionId, owner);
const answer = await api?.channels.list();
```

## Operations

A key ending in `?` may be missing or null.

### `channels.list`

`GET /users/me/channels` · [docs](https://docs.mattermost.com/api/reference/get-channels-for-user)

Returns a list, each an object with `id` (a string), `name?` (a string), `display_name?` (a string), `type?` (a string), `team_id?` (a string), `create_at?` (an integer), `update_at?` (an integer).

### `posts.list`

`GET /channels/{channel_id}/posts` · [docs](https://docs.mattermost.com/api/reference/get-posts-for-channel)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | path | a string | yes |  |
| `page` | query | an integer | no |  |
| `per_page` | query | an integer | no | At most 200. |

Returns an object with `order?` (a list, each a string), `posts?` (any JSON value), `has_next?` (a boolean), `next_post_id?` (a string), `prev_post_id?` (a string).

### `posts.create`

`POST /posts` · [docs](https://docs.mattermost.com/api/reference/create-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | body | a string | yes |  |
| `message` | body | a string | yes |  |
| `root_id` | body | a string | no |  |

Returns an object with `id` (a string), `message?` (a string), `channel_id?` (a string), `root_id?` (a string), `user_id?` (a string), `create_at?` (an integer), `update_at?` (an integer).

### `users.list`

`GET /users` · [docs](https://docs.mattermost.com/api/reference/get-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `in_channel` | query | a string | no |  |
| `per_page` | query | an integer | no | At most 200. |

Returns a list, each an object with `id` (a string), `username?` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `create_at?` (an integer), `update_at?` (an integer).

Paged (`page`): a walk reads each answer.
