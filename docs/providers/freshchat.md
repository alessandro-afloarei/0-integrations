# Freshchat

Generated from [`src/catalogue/freshchat.ts`](../../src/catalogue/freshchat.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.freshchat.com/api/#authentication>
- Import: `import { freshchat } from '0-integrations/catalogue/freshchat'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Account host | the user | Your account's host, like yourcompany.freshchat.com; for chat in Freshsales Suite, the host of "Your chat URL" under Settings, Admin Settings, Website Tracking and APIs, API Settings. |
| `apiKey` | API key | the user, secret | Generated under Admin, Configure, API Tokens (in Freshsales Suite: the same API Settings page). Each token has a lifetime. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /users/{user_id}/conversations` · [docs](<https://developers.freshchat.com/api/#retrieve_all_conversation_for_a_user>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `user_id` | path | `string` | yes |

Returns `{ conversations: { id: string }[] }`.

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://developers.freshchat.com/api/#retrieve_a_conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `string` | yes |

Returns `{ conversation_id: string; status?: string; channel_id?: string; assigned_agent_id?: string; assigned_group_id?: string; app_id?: string; properties?: unknown }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://developers.freshchat.com/api/#create_a_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | body | `string` | yes | The topic the conversation is created under: an id from channels.list. |
| `messages` | body | `{ actor_type: "agent"; actor_id: string; message_parts?: { text: { content: string } }[] }[]` | yes | Each an agent's: actor\_id is the agent the page requires. |
| `users` | body | `{ id: string }[]` | yes | The user the conversation is with. |
| `status` | body | `string` (`new`, `assigned`, `resolved`, `reopened`) | no |  |
| `assigned_agent_id` | body | `string` | no |  |
| `assigned_group_id` | body | `string` | no |  |
| `properties` | body | `unknown` | no | Only for chat accounts in Freshsales Suite. |

Returns `{ conversation_id: string; status?: string; channel_id?: string; assigned_agent_id?: string; assigned_group_id?: string; app_id?: string; properties?: unknown }`.

### `api.conversations.update(…)`

`PUT /conversations/{conversation_id}` · [docs](<https://developers.freshchat.com/api/#update_a_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `status` | body | `string` (`new`, `assigned`, `resolved`, `reopened`) | no |  |
| `assigned_agent_id` | body | `string` | no | With status assigned, give this or assigned\_group\_id. |
| `assigned_group_id` | body | `string` | no |  |
| `properties` | body | `unknown` | no | Only for chat accounts in Freshsales Suite. |

Returns `{ conversation_id: string; status?: string; channel_id?: string; assigned_agent_id?: string; assigned_group_id?: string; app_id?: string; properties?: unknown }`.

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://developers.freshchat.com/api/#list_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `from_time` | query | `string` | no |  |
| `page` | query | `integer` | no | 1 by default. |
| `items_per_page` | query | `integer` | no | 20 by default, at most 50. |

Returns `{ messages: { id: string; conversation_id?: string; message_type?: string; actor_type?: string; actor_id?: string; user_id?: string; created_time?: string; message_parts?: unknown }[] }`.

### `api.messages.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://developers.freshchat.com/api/#send_message_to_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `actor_type` | body | `"agent"` | yes |  |
| `actor_id` | body | `string` | yes | The agent sending the message. |
| `message_parts` | body | `{ text: { content: string } }[]` | no | The text of the message. |
| `message_type` | body | `string` (`normal`, `private`) | no | normal by default; private keeps the message internal, not visible to the user. |

Returns `{ id: string; conversation_id?: string; message_type?: string; actor_type?: string; actor_id?: string; user_id?: string; created_time?: string; message_parts?: unknown }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.freshchat.com/api/#list_users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first_name` | query | `string` | no |  |
| `last_name` | query | `string` | no |  |
| `email` | query | `string` | no |  |
| `reference_id` | query | `string` | no |  |
| `phone_no` | query | `string` | no |  |
| `created_from` | query | `string` | no |  |
| `created_to` | query | `string` | no |  |
| `updated_from` | query | `string` | no |  |
| `updated_to` | query | `string` | no |  |
| `items_per_page` | query | `integer` | no | 10 by default. |

Require at least one set: `first_name`; or `last_name`; or `email`; or `reference_id`; or `phone_no`; or `created_from`; or `created_to`; or `updated_from`; or `updated_to`.

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; phone?: string; reference_id?: string; created_time?: string; updated_time?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.channels.list(…)`

`GET /channels` · [docs](<https://developers.freshchat.com/api/#list_all_channels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `locale` | query | `string` | no | An ISO-639 code: the topics in that language; without it, the primary language's. |
| `items_per_page` | query | `integer` | no | 10 by default. |

Yields `{ id: string; name?: string; enabled?: boolean; public?: boolean; locale?: string; updated_time?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

RSA (rsa-sha256): `x-freshchat-signature` is the base64 signature of the raw body; secret is SPKI PEM public key.

Webhook endpoint: `<baseUrl>/webhooks/freshchat`.
