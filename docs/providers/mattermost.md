# Mattermost

Generated from [`src/catalogue/mattermost.ts`](../../src/catalogue/mattermost.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.mattermost.com/api/reference/mattermost-api>
- Id: `mattermost`, imported from `0-integrations/catalogue/mattermost`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.mattermost` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Mattermost host | the app (pin it in `oauth.mattermost.values`) |  |  | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/mattermost`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth/access_token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(mattermost, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Mattermost host | the person |  |  | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |
| `accessToken` | Personal access token | the person, secret |  |  | A System Admin enables them under System Console, then Integrations, then Integration Management; by default only System Admins can create one. It does not expire. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.channels.list(…)`

`GET /users/me/channels` · [docs](<https://docs.mattermost.com/api/reference/get-channels-for-user>)

Returns a list, each an object with `id` (a string), `name?` (a string), `display_name?` (a string), `type?` (a string), `team_id?` (a string), `create_at?` (an integer), `update_at?` (an integer).

### `api.posts.list(…)`

`GET /channels/{channel_id}/posts` · [docs](<https://docs.mattermost.com/api/reference/get-posts-for-channel>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | path | a string | yes |  |
| `page` | query | an integer | no |  |
| `per_page` | query | an integer | no | At most 200. |

Returns an object with `order?` (a list, each a string), `posts?` (any JSON value), `has_next?` (a boolean), `next_post_id?` (a string), `prev_post_id?` (a string).

### `api.posts.create(…)`

`POST /posts` · [docs](<https://docs.mattermost.com/api/reference/create-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | body | a string | yes |  |
| `message` | body | a string | yes |  |
| `root_id` | body | a string | no |  |

Returns an object with `id` (a string), `message?` (a string), `channel_id?` (a string), `root_id?` (a string), `user_id?` (a string), `create_at?` (an integer), `update_at?` (an integer).

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.mattermost.com/api/reference/get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `in_channel` | query | a string | no |  |
| `per_page` | query | an integer | no | At most 200. |

Yields each record: an object with `id` (a string), `username?` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `create_at?` (an integer), `update_at?` (an integer).

Paged (`page`), read with `for await`.
