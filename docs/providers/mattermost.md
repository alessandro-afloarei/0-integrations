# Mattermost

Generated from [`src/catalogue/mattermost.ts`](../../src/catalogue/mattermost.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.mattermost.com/api/reference/mattermost-api>
- Import: `import { mattermost } from '0-integrations/catalogue/mattermost'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.mattermost` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Mattermost host | the app (pin it in `oauth.mattermost.values`) | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |

- Redirect URI: `<baseUrl>/callback/mattermost`.
- Scopes: none.
- Refresh: `https://{host}/oauth/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(mattermost, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Mattermost host | the user | Your server's Site URL without https://: its host name, with the port when it is not a standard one (chat.example.com:8443), and its subpath if it has one (example.com/company/mattermost). A server on plain HTTP (its Web server connection security left Not specified, so Mattermost connects over an unsecure connection, with no proxy in front that ends TLS), or with a certificate that is not publicly trusted, cannot connect. For OAuth 2, a System Admin enables the OAuth 2.0 service provider there, and the app is registered on that server. |
| `accessToken` | Personal access token | the user, secret | A System Admin enables them under System Console, then Integrations, then Integration Management; by default only System Admins can create one. It does not expire. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.channels.list(…)`

`GET /users/me/channels` · [docs](<https://docs.mattermost.com/api/reference/get-channels-for-user>)

Returns `{ id: string; name?: string; display_name?: string; type?: string; team_id?: string; create_at?: integer; update_at?: integer }[]`.

### `api.posts.list(…)`

`GET /channels/{channel_id}/posts` · [docs](<https://docs.mattermost.com/api/reference/get-posts-for-channel>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | path | `string` | yes |  |
| `page` | query | `integer` | no |  |
| `per_page` | query | `integer` | no | At most 200. |

Returns `{ order?: string[]; posts?: unknown; has_next?: boolean; next_post_id?: string; prev_post_id?: string }`.

### `api.posts.create(…)`

`POST /posts` · [docs](<https://docs.mattermost.com/api/reference/create-post>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `channel_id` | body | `string` | yes |
| `message` | body | `string` | yes |
| `root_id` | body | `string` | no |

Returns `{ id: string; message?: string; channel_id?: string; root_id?: string; user_id?: string; create_at?: integer; update_at?: integer }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.mattermost.com/api/reference/get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `in_channel` | query | `string` | no |  |
| `per_page` | query | `integer` | no | At most 200. |

Yields `{ id: string; username?: string; first_name?: string; last_name?: string; email?: string; create_at?: integer; update_at?: integer }`.

Paged (`page`), read with `for await`.
