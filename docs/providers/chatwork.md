# Chatwork

Generated from [`src/catalogue/chatwork.ts`](../../src/catalogue/chatwork.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `chatwork`, imported from `0-integrations/catalogue/chatwork`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.chatwork.com/docs/endpoints
- Base URL: `https://api.chatwork.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://www.chatwork.com/packages/oauth2/login.php`; the code is exchanged at `https://oauth.chatwork.com/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own account: Chatwork's API terms forbid letting a third party use your token, so an app for other people connects with the OAuth 2 sign-in. |

- Scopes asked: `users.profile.me:read`, `rooms.info:read`, `rooms.messages:read`, `contacts.all:read`, `rooms.messages:write`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.chatwork.com/token`.
- Revoke: none declared.

```ts
import { chatwork } from '0-integrations/catalogue/chatwork';

// In integrations({ ... }):
entries: [chatwork],
oauth: { chatwork: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/chatwork; the person starts with a form posted to https://app.example.com/api/integrations/connect/chatwork.
const api = await app.open(chatwork, connectionId, owner);
const answer = await api?.rooms.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own account: Chatwork's API terms forbid letting a third party use your token, so an app for other people connects with the OAuth 2 sign-in. |

```ts
import { chatwork } from '0-integrations/catalogue/chatwork';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(chatwork, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/chatwork.
const api = await app.open(chatwork, connectionId, owner);
const answer = await api?.rooms.list();
```

## Operations

A key ending in `?` may be missing or null.

### `rooms.list`

`GET /rooms` · [docs](https://developer.chatwork.com/reference/get-rooms)

Returns a list, each an object with `room_id` (an integer), `name` (a string), `type` (a string), `last_update_time` (an integer).

### `messages.list`

`GET /rooms/{room_id}/messages` · [docs](https://developer.chatwork.com/reference/get-rooms-room_id-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | an integer | yes |  |
| `force` | query | `1` | yes | Always 1: the latest messages, up to 100. 0, the default, answers only those new since the last read. |

Returns a list, each an object with `message_id` (a string), `account` (an object with `account_id` (an integer), `name` (a string)), `body` (a string), `send_time` (an integer), `update_time` (an integer).

### `messages.create`

`POST /rooms/{room_id}/messages` · [docs](https://developer.chatwork.com/reference/post-rooms-room_id-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | an integer | yes |  |
| `body` | form | a string | yes |  |
| `self_unread` | form | an integer | no | 1 leaves the message unread for you; 0, the default, marks it read. |

Returns an object with `message_id` (a string).

### `contacts.list`

`GET /contacts` · [docs](https://developer.chatwork.com/reference/get-contacts)

Returns a list, each an object with `account_id` (an integer), `room_id` (an integer), `name` (a string), `chatwork_id` (a string), `organization_id` (an integer), `organization_name` (a string), `department` (a string).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-chatworkwebhooksignature` header; the key is the secret's base64 decoding.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/chatwork` once `webhooks: { secrets: { chatwork: secret } }` holds the secret.
