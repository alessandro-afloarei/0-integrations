# Zulip

Generated from [`src/catalogue/zulip.ts`](../../src/catalogue/zulip.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zulip`, imported from `0-integrations/catalogue/zulip`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://zulip.com/api/http-headers
- Base URL: `https://{host}/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Zulip host | the person |  |  | Your organization's host name, such as your-org.zulipchat.com, without https://. A self-hosted server set up to use an HTTPS port other than 443 adds that port (zulip.example.com:12345). A server on plain HTTP, or with a self-signed or other certificate that is not publicly trusted, cannot connect. |
| `email` | API email | the person |  |  | The email address of the account (or bot) the API key belongs to. |
| `apiKey` | API key | the person, secret |  |  | Under Personal settings, then Account & privacy, with Manage your API key; a bot's is under Personal settings, then Bots. |

```ts
import { zulip } from '0-integrations/catalogue/zulip';

// In integrations({ ... }):
entries: [zulip],

// The person's form posts { secret: { apiKey }, values: { host, email } } to https://app.example.com/api/integrations/connect/zulip.
const api = await app.open(zulip, connectionId, owner);
const answer = await api?.channels.list();
```

## Operations

A key ending in `?` may be missing or null.

### `channels.list`

`GET /streams` · [docs](https://zulip.com/api/get-streams)

Returns an object with `streams` (a list, each an object with `stream_id` (an integer), `name?` (a string), `is_archived?` (a boolean), `date_created?` (an integer)).

### `messages.list`

`GET /messages` · [docs](https://zulip.com/api/get-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `anchor` | query | a string | no | A message id, or newest or oldest. |
| `num_before` | query | an integer | yes |  |
| `num_after` | query | an integer | yes |  |
| `narrow` | query | a string | no | JSON, such as [{"operator": "channel", "operand": "Denmark"}]. |

Returns an object with `messages` (a list, each an object with `id` (an integer), `sender_id?` (an integer), `stream_id?` (an integer), `subject?` (a string), `content?` (a string), `timestamp?` (an integer)), `found_newest?` (a boolean), `found_oldest?` (a boolean).

### `messages.create`

`POST /messages` · [docs](https://zulip.com/api/send-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | form | a string, one of `direct`, `channel`, `stream`, `private` | yes |  |
| `to` | form | a string | yes | A channel's name or ID; for a direct message, a JSON list of user IDs or emails, such as [9, 10]. |
| `content` | form | a string | yes |  |
| `topic` | form | a string | no | Required for a channel message (stream or channel), ignored otherwise. |

Returns an object with `id` (an integer), `message_url?` (a string).

### `users.list`

`GET /users` · [docs](https://zulip.com/api/get-users)

Returns an object with `members` (a list, each an object with `user_id` (an integer), `full_name?` (a string), `email?` (a string), `date_joined?` (a string)).
