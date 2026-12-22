# Chatwork

Generated from [`src/catalogue/chatwork.ts`](../../src/catalogue/chatwork.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.chatwork.com/docs/endpoints>
- Import: `import { chatwork } from '0-integrations/catalogue/chatwork'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.chatwork.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.chatwork` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://www.chatwork.com/packages/oauth2/login.php`; the code is exchanged at `https://oauth.chatwork.com/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/chatwork`.
- Scopes: `users.profile.me:read`, `rooms.info:read`, `rooms.messages:read`, `contacts.all:read`, `rooms.messages:write`, `offline_access`.
- Refresh: `https://oauth.chatwork.com/token`.
- Revoke: none declared.

### Key

Use `signInWith(chatwork, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-chatworktoken` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own account: Chatwork's API terms forbid letting a third party use your token, so an app for other people connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.rooms.list(…)`

`GET /rooms` · [docs](<https://developer.chatwork.com/reference/get-rooms>)

Returns `{ room_id: integer; name: string; type: string; last_update_time: integer }[]`.

### `api.messages.list(…)`

`GET /rooms/{room_id}/messages` · [docs](<https://developer.chatwork.com/reference/get-rooms-room_id-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | `integer` | yes |  |
| `force` | query | `"1"` | yes | Always 1: the latest messages, up to 100. 0, the default, answers only those new since the last read. |

Returns `{ message_id: string; account: { account_id: integer; name: string }; body: string; send_time: integer; update_time: integer }[]` (or `null` on empty 204).

### `api.messages.create(…)`

`POST /rooms/{room_id}/messages` · [docs](<https://developer.chatwork.com/reference/post-rooms-room_id-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_id` | path | `integer` | yes |  |
| `body` | form | `string` | yes |  |
| `self_unread` | form | `integer` | no | 1 leaves the message unread for you; 0, the default, marks it read. |

Returns `{ message_id: string }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.chatwork.com/reference/get-contacts>)

Returns `{ account_id: integer; room_id: integer; name: string; chatwork_id: string; organization_id: integer; organization_name: string; department: string }[]` (or `null` on empty 204).

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-chatworkwebhooksignature` (secret base64-decoded).

Webhook endpoint: `<baseUrl>/webhooks/chatwork`.
