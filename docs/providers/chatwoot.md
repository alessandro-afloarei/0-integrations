# Chatwoot

Generated from [`src/catalogue/chatwoot.ts`](../../src/catalogue/chatwoot.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `chatwoot`, imported from `0-integrations/catalogue/chatwoot`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.chatwoot.com/api-reference/profile/fetch-user-profile
- Base URL: `https://{host}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Chatwoot host | the person | `app.chatwoot.com` |  | app.chatwoot.com, or the host name of your own Chatwoot (4.19.0 or later), without https://, with its port if it is not 443 (chat.example.com:8443). A server on plain HTTP (such as an installation reached at http://<IP address>:3000, before a domain is set up), or one with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Access token | the person, secret |  |  | Your user access token, under Profile Settings. |

```ts
import { chatwoot } from '0-integrations/catalogue/chatwoot';

// In integrations({ ... }):
entries: [chatwoot],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/chatwoot.
const api = await app.open(chatwoot, connectionId, owner);
const answer = await api?.conversations.list({ account_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /api/v1/accounts/{account_id}/conversations` · [docs](https://developers.chatwoot.com/api-reference/conversations/conversations-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `assignee_type` | query | a string, one of `me`, `unassigned`, `all`, `assigned` | no |  |
| `status` | query | a string, one of `all`, `open`, `resolved`, `pending`, `snoozed` | no | open by default. |
| `q` | query | a string | no | Conversations with messages holding this term. |
| `inbox_id` | query | an integer | no |  |
| `team_id` | query | an integer | no |  |

Returns an object with `data` (an object with `payload` (a list, each an object with `id` (a number), `account_id?` (a number), `inbox_id?` (a number), `status?` (a string), `priority?` (a string), `created_at?` (a number), `updated_at?` (a number), `last_activity_at?` (a number))).

Paged (`page`): a walk reads the records at `data.payload`.

### `conversations.get`

`GET /api/v1/accounts/{account_id}/conversations/{conversation_id}` · [docs](https://developers.chatwoot.com/api-reference/conversations/conversation-details)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `conversation_id` | path | an integer | yes |  |

Returns an object with `id` (a number), `account_id?` (a number), `inbox_id?` (a number), `status?` (a string), `priority?` (a string), `created_at?` (a number), `updated_at?` (a number), `last_activity_at?` (a number), or null when it is not found.

### `conversations.create`

`POST /api/v1/accounts/{account_id}/conversations` · [docs](https://developers.chatwoot.com/api-reference/conversations/create-new-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `source_id` | body | a string | yes |  |
| `inbox_id` | body | an integer | no |  |
| `contact_id` | body | an integer | no |  |
| `status` | body | a string, one of `open`, `resolved`, `pending` | no |  |
| `assignee_id` | body | an integer | no |  |
| `team_id` | body | an integer | no |  |
| `message` | body | an object with `content` (a string) | no | The first message, sent to the conversation. |

Returns an object with `id` (a number), `account_id?` (a number), `inbox_id?` (a number), `status?` (a string), `priority?` (a string), `created_at?` (a number), `updated_at?` (a number), `last_activity_at?` (a number).

### `conversations.update`

`PATCH /api/v1/accounts/{account_id}/conversations/{conversation_id}` · [docs](https://developers.chatwoot.com/api-reference/conversations/update-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `conversation_id` | path | an integer | yes |  |
| `priority` | body | a string, one of `urgent`, `high`, `medium`, `low`, or null | no | null clears it. |

Returns an object with `id` (a number), `account_id?` (a number), `inbox_id?` (a number), `status?` (a string), `priority?` (a string), `created_at?` (a number), `updated_at?` (a number), `last_activity_at?` (a number).

### `messages.list`

`GET /api/v1/accounts/{account_id}/conversations/{conversation_id}/messages` · [docs](https://developers.chatwoot.com/api-reference/messages/get-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `conversation_id` | path | an integer | yes |  |
| `after` | query | an integer | no | A message id: up to 100 messages after it, oldest first. |
| `before` | query | an integer | no | A message id: up to 20 messages before it, oldest first. |

Returns an object with `payload` (a list, each an object with `id` (a number), `conversation_id?` (a number), `content?` (any JSON value), `message_type?` (an integer), `private?` (a boolean), `status?` (a string), `created_at?` (an integer)).

### `messages.create`

`POST /api/v1/accounts/{account_id}/conversations/{conversation_id}/messages` · [docs](https://developers.chatwoot.com/api-reference/messages/create-new-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `conversation_id` | path | an integer | yes |  |
| `content` | body | a string | yes |  |
| `message_type` | body | `outgoing` | no | The agent's message. |
| `private` | body | a boolean | no | true makes it a private note. |

Returns an object with `id` (a number), `conversation_id?` (a number), `content?` (any JSON value), `message_type?` (an integer), `private?` (a boolean), `status?` (a string), `created_at?` (an integer).

### `contacts.list`

`GET /api/v1/accounts/{account_id}/contacts` · [docs](https://developers.chatwoot.com/api-reference/contacts/list-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | an integer | yes | The numeric ID of the account. |
| `sort` | query | a string, one of `name`, `email`, `phone_number`, `last_activity_at`, `-name`, `-email`, `-phone_number`, `-last_activity_at` | no |  |

Returns an object with `payload` (a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone_number?` (a string), `identifier?` (a string), `blocked?` (a boolean), `created_at?` (an integer), `last_activity_at?` (an integer)).

Paged (`page`): a walk reads the records at `payload`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-chatwoot-signature` header after `sha256=`.
The timestamp, in the `x-chatwoot-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/chatwoot` once `webhooks: { secrets: { chatwoot: secret } }` holds the secret.
