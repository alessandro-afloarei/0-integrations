# Freshchat

Generated from [`src/catalogue/freshchat.ts`](../../src/catalogue/freshchat.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.freshchat.com/api/#authentication>
- Id: `freshchat`, imported from `0-integrations/catalogue/freshchat`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Account host | the person |  |  | Your account's host, like yourcompany.freshchat.com; for chat in Freshsales Suite, the host of "Your chat URL" under Settings, Admin Settings, Website Tracking and APIs, API Settings. |
| `apiKey` | API key | the person, secret |  |  | Generated under Admin, Configure, API Tokens (in Freshsales Suite: the same API Settings page). Each token has a lifetime. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /users/{user_id}/conversations` · [docs](<https://developers.freshchat.com/api/#retrieve_all_conversation_for_a_user>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | path | a string | yes |  |

Returns an object with `conversations` (a list, each an object with `id` (a string)).

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://developers.freshchat.com/api/#retrieve_a_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |

Returns an object with `conversation_id` (a string), `status?` (a string), `channel_id?` (a string), `assigned_agent_id?` (a string), `assigned_group_id?` (a string), `app_id?` (a string), `properties?` (any JSON value), or `null` when it is not found.

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://developers.freshchat.com/api/#create_a_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | body | a string | yes | The topic the conversation is created under: an id from channels.list. |
| `messages` | body | a list, each an object with `actor_type` (`agent`), `actor_id` (a string), `message_parts?` (a list, each an object with `text` (an object with `content` (a string))) | yes | Each an agent's: actor\_id is the agent the page requires. |
| `users` | body | a list, each an object with `id` (a string) | yes | The user the conversation is with. |
| `status` | body | a string, one of `new`, `assigned`, `resolved`, `reopened` | no |  |
| `assigned_agent_id` | body | a string | no |  |
| `assigned_group_id` | body | a string | no |  |
| `properties` | body | any JSON value | no | Only for chat accounts in Freshsales Suite. |

Returns an object with `conversation_id` (a string), `status?` (a string), `channel_id?` (a string), `assigned_agent_id?` (a string), `assigned_group_id?` (a string), `app_id?` (a string), `properties?` (any JSON value).

### `api.conversations.update(…)`

`PUT /conversations/{conversation_id}` · [docs](<https://developers.freshchat.com/api/#update_a_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `status` | body | a string, one of `new`, `assigned`, `resolved`, `reopened` | no |  |
| `assigned_agent_id` | body | a string | no | With status assigned, give this or assigned\_group\_id. |
| `assigned_group_id` | body | a string | no |  |
| `properties` | body | any JSON value | no | Only for chat accounts in Freshsales Suite. |

Returns an object with `conversation_id` (a string), `status?` (a string), `channel_id?` (a string), `assigned_agent_id?` (a string), `assigned_group_id?` (a string), `app_id?` (a string), `properties?` (any JSON value).

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://developers.freshchat.com/api/#list_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `from_time` | query | a string | no |  |
| `page` | query | an integer | no | 1 by default. |
| `items_per_page` | query | an integer | no | 20 by default, at most 50. |

Returns an object with `messages` (a list, each an object with `id` (a string), `conversation_id?` (a string), `message_type?` (a string), `actor_type?` (a string), `actor_id?` (a string), `user_id?` (a string), `created_time?` (a string), `message_parts?` (any JSON value)).

### `api.messages.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://developers.freshchat.com/api/#send_message_to_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `actor_type` | body | `agent` | yes |  |
| `actor_id` | body | a string | yes | The agent sending the message. |
| `message_parts` | body | a list, each an object with `text` (an object with `content` (a string)) | no | The text of the message. |
| `message_type` | body | a string, one of `normal`, `private` | no | normal by default; private keeps the message internal, not visible to the user. |

Returns an object with `id` (a string), `conversation_id?` (a string), `message_type?` (a string), `actor_type?` (a string), `actor_id?` (a string), `user_id?` (a string), `created_time?` (a string), `message_parts?` (any JSON value).

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.freshchat.com/api/#list_users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first_name` | query | a string | no |  |
| `last_name` | query | a string | no |  |
| `email` | query | a string | no |  |
| `reference_id` | query | a string | no |  |
| `phone_no` | query | a string | no |  |
| `created_from` | query | a string | no |  |
| `created_to` | query | a string | no |  |
| `updated_from` | query | a string | no |  |
| `updated_to` | query | a string | no |  |
| `items_per_page` | query | an integer | no | 10 by default. |

Give every argument of at least one set: `first_name`; or `last_name`; or `email`; or `reference_id`; or `phone_no`; or `created_from`; or `created_to`; or `updated_from`; or `updated_to`.

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `reference_id?` (a string), `created_time?` (a string), `updated_time?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.channels.list(…)`

`GET /channels` · [docs](<https://developers.freshchat.com/api/#list_all_channels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `locale` | query | a string | no | An ISO-639 code: the topics in that language; without it, the primary language's. |
| `items_per_page` | query | an integer | no | 10 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `enabled?` (a boolean), `public?` (a boolean), `locale?` (a string), `updated_time?` (a string).

Paged (`nextUrl`), read with `for await`.

## Webhook

RSA (rsa-sha256): the `x-freshchat-signature` header is the base64 signature of the raw body; the secret is the provider's public key, SPKI PEM.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/freshchat`.
