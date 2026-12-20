# Chatwoot

Generated from [`src/catalogue/chatwoot.ts`](../../src/catalogue/chatwoot.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.chatwoot.com/api-reference/profile/fetch-user-profile>
- Import: `import { chatwoot } from '0-integrations/catalogue/chatwoot'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | Chatwoot host | the user | `app.chatwoot.com` | app.chatwoot.com, or the host name of your own Chatwoot (4.19.0 or later), without https://, with its port if it is not 443 (chat.example.com:8443). A server on plain HTTP (such as an installation reached at http://\<IP address\>:3000, before a domain is set up), or one with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Access token | the user, secret |  | Your user access token, under Profile Settings. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /api/v1/accounts/{account_id}/conversations` · [docs](<https://developers.chatwoot.com/api-reference/conversations/conversations-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `assignee_type` | query | `string` (`me`, `unassigned`, `all`, `assigned`) | no |  |
| `status` | query | `string` (`all`, `open`, `resolved`, `pending`, `snoozed`) | no | open by default. |
| `q` | query | `string` | no | Conversations with messages holding this term. |
| `inbox_id` | query | `integer` | no |  |
| `team_id` | query | `integer` | no |  |

Yields `{ id: number; account_id?: number; inbox_id?: number; status?: string; priority?: string; created_at?: number; updated_at?: number; last_activity_at?: number }`.

Paged (`page`), read with `for await`.

### `api.conversations.get(…)`

`GET /api/v1/accounts/{account_id}/conversations/{conversation_id}` · [docs](<https://developers.chatwoot.com/api-reference/conversations/conversation-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `conversation_id` | path | `integer` | yes |  |

Returns `{ id: number; account_id?: number; inbox_id?: number; status?: string; priority?: string; created_at?: number; updated_at?: number; last_activity_at?: number }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /api/v1/accounts/{account_id}/conversations` · [docs](<https://developers.chatwoot.com/api-reference/conversations/create-new-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `source_id` | body | `string` | yes |  |
| `inbox_id` | body | `integer` | no |  |
| `contact_id` | body | `integer` | no |  |
| `status` | body | `string` (`open`, `resolved`, `pending`) | no |  |
| `assignee_id` | body | `integer` | no |  |
| `team_id` | body | `integer` | no |  |
| `message` | body | `{ content: string }` | no | The first message, sent to the conversation. |

Returns `{ id: number; account_id?: number; inbox_id?: number; status?: string; priority?: string; created_at?: number; updated_at?: number; last_activity_at?: number }`.

### `api.conversations.update(…)`

`PATCH /api/v1/accounts/{account_id}/conversations/{conversation_id}` · [docs](<https://developers.chatwoot.com/api-reference/conversations/update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `conversation_id` | path | `integer` | yes |  |
| `priority` | body | `string` (`urgent`, `high`, `medium`, `low`) or `null` | no | null clears it. |

Returns `{ id: number; account_id?: number; inbox_id?: number; status?: string; priority?: string; created_at?: number; updated_at?: number; last_activity_at?: number }`.

### `api.messages.list(…)`

`GET /api/v1/accounts/{account_id}/conversations/{conversation_id}/messages` · [docs](<https://developers.chatwoot.com/api-reference/messages/get-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `conversation_id` | path | `integer` | yes |  |
| `after` | query | `integer` | no | A message id: up to 100 messages after it, oldest first. |
| `before` | query | `integer` | no | A message id: up to 20 messages before it, oldest first. |

Returns `{ payload: { id: number; conversation_id?: number; content?: unknown; message_type?: integer; private?: boolean; status?: string; created_at?: integer }[] }`.

### `api.messages.create(…)`

`POST /api/v1/accounts/{account_id}/conversations/{conversation_id}/messages` · [docs](<https://developers.chatwoot.com/api-reference/messages/create-new-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `conversation_id` | path | `integer` | yes |  |
| `content` | body | `string` | yes |  |
| `message_type` | body | `"outgoing"` | no | The agent's message. |
| `private` | body | `boolean` | no | true makes it a private note. |

Returns `{ id: number; conversation_id?: number; content?: unknown; message_type?: integer; private?: boolean; status?: string; created_at?: integer }`.

### `api.contacts.list(…)`

`GET /api/v1/accounts/{account_id}/contacts` · [docs](<https://developers.chatwoot.com/api-reference/contacts/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `integer` | yes | The numeric ID of the account. |
| `sort` | query | `string` (`name`, `email`, `phone_number`, `last_activity_at`, `-name`, `-email`, `-phone_number`, `-last_activity_at`) | no |  |

Yields `{ id: integer; name?: string; email?: string; phone_number?: string; identifier?: string; blocked?: boolean; created_at?: integer; last_activity_at?: integer }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-chatwoot-signature` after `sha256=`.
Timestamp in `x-chatwoot-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/chatwoot`.
