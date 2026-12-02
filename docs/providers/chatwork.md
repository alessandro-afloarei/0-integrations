# Chatwork

Generated from [`src/catalogue/chatwork.ts`](../../src/catalogue/chatwork.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.chatwork.com/docs/endpoints>
- Id: `chatwork`, imported from `0-integrations/catalogue/chatwork`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.chatwork.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.chatwork` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://www.chatwork.com/packages/oauth2/login.php`; the code is exchanged at `https://oauth.chatwork.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/chatwork`.
- Scopes asked: `users.profile.me:read`, `rooms.info:read`, `rooms.messages:read`, `contacts.all:read`, `rooms.messages:write`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.chatwork.com/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(chatwork, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-chatworktoken` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own account: Chatwork's API terms forbid letting a third party use your token, so an app for other people connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.rooms.list(…)`

`GET /rooms` · [docs](<https://developer.chatwork.com/reference/get-rooms>)

Returns a list, each an object with `room_id` (an integer), `name` (a string), `type` (a string), `last_update_time` (an integer).

### `api.messages.list(…)`

`GET /rooms/{room_id}/messages` · [docs](<https://developer.chatwork.com/reference/get-rooms-room_id-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | an integer | yes |  |
| `force` | query | `1` | yes | Always 1: the latest messages, up to 100. 0, the default, answers only those new since the last read. |

Returns a list, each an object with `message_id` (a string), `account` (an object with `account_id` (an integer), `name` (a string)), `body` (a string), `send_time` (an integer), `update_time` (an integer), or `null` when the provider answers an empty 204.

### `api.messages.create(…)`

`POST /rooms/{room_id}/messages` · [docs](<https://developer.chatwork.com/reference/post-rooms-room_id-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | an integer | yes |  |
| `body` | form | a string | yes |  |
| `self_unread` | form | an integer | no | 1 leaves the message unread for you; 0, the default, marks it read. |

Returns an object with `message_id` (a string).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.chatwork.com/reference/get-contacts>)

Returns a list, each an object with `account_id` (an integer), `room_id` (an integer), `name` (a string), `chatwork_id` (a string), `organization_id` (an integer), `organization_name` (a string), `department` (a string), or `null` when the provider answers an empty 204.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-chatworkwebhooksignature` header; the key is the secret's base64 decoding.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/chatwork`.
