# Zulip

Generated from [`src/catalogue/zulip.ts`](../../src/catalogue/zulip.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://zulip.com/api/http-headers>
- Import: `import { zulip } from '0-integrations/catalogue/zulip'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Zulip host | the user | Your organization's host name, such as your-org.zulipchat.com, without https://. A self-hosted server set up to use an HTTPS port other than 443 adds that port (zulip.example.com:12345). A server on plain HTTP, or with a self-signed or other certificate that is not publicly trusted, cannot connect. |
| `email` | API email | the user | The email address of the account (or bot) the API key belongs to. |
| `apiKey` | API key | the user, secret | Under Personal settings, then Account \& privacy, with Manage your API key; a bot's is under Personal settings, then Bots. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.channels.list(…)`

`GET /streams` · [docs](<https://zulip.com/api/get-streams>)

Returns `{ streams: { stream_id: integer; name?: string; is_archived?: boolean; date_created?: integer }[] }`.

### `api.messages.list(…)`

`GET /messages` · [docs](<https://zulip.com/api/get-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `anchor` | query | `string` | no | A message id, or newest or oldest. |
| `num_before` | query | `integer` | yes |  |
| `num_after` | query | `integer` | yes |  |
| `narrow` | query | `string` | no | JSON, such as \[{"operator": "channel", "operand": "Denmark"}\]. |

Returns `{ messages: { id: integer; sender_id?: integer; stream_id?: integer; subject?: string; content?: string; timestamp?: integer }[]; found_newest?: boolean; found_oldest?: boolean }`.

### `api.messages.create(…)`

`POST /messages` · [docs](<https://zulip.com/api/send-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | form | `string` (`direct`, `channel`, `stream`, `private`) | yes |  |
| `to` | form | `string` | yes | A channel's name or ID; for a direct message, a JSON list of user IDs or emails, such as \[9, 10\]. |
| `content` | form | `string` | yes |  |
| `topic` | form | `string` | no | Required for a channel message (stream or channel), ignored otherwise. |

Returns `{ id: integer; message_url?: string }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://zulip.com/api/get-users>)

Returns `{ members: { user_id: integer; full_name?: string; email?: string; date_joined?: string }[] }`.
