# Gladly

Generated from [`src/catalogue/gladly.ts`](../../src/catalogue/gladly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.gladly.com/rest/#section/Authentication>
- Import: `import { gladly } from '0-integrations/catalogue/gladly'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{organization}.gladly.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `organization` | Gladly organization | the user | The first part of your Gladly address: example in https://example.gladly.com. A sandbox on gladly.qa cannot connect. |
| `email` | Agent email | the user | The email of the Gladly user the token belongs to. |
| `apiToken` | API token | the user, secret | For your own Gladly account: Gladly's terms license the service for your own internal use. A token of a user with the API User permission, under More settings \> API Tokens. It can make any API request without restriction, deleting customers and sending email and SMS included. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /customers/{customerId}/conversations` · [docs](<https://developer.gladly.com/rest/#operation/getConversations>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customerId` | path | `string` | yes |

Returns `{ id: string; customerId: string; inboxId: string; status: string; agentId?: string; createdAt: string; closedAt?: string }[]`.

### `api.conversations.get(…)`

`GET /conversations/{conversationId}` · [docs](<https://developer.gladly.com/rest/#operation/getConversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `string` | yes |

Returns `{ id: string; customerId: string; inboxId: string; status: string; agentId?: string; createdAt: string; closedAt?: string }` (or `null` on 404).

### `api.conversations.update(…)`

`PATCH /conversations/{conversationId}` · [docs](<https://developer.gladly.com/rest/#operation/patchConversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `string` | yes |  |
| `assignee` | body | `{ inboxId: string; agentId?: string }` | no | The inbox, and the agent in it. |
| `status` | body | `{ value: string; force?: boolean }` | no | value CLOSED or OPEN (the entry does not check it); force closes one still waiting for a reply. |

Returns provider response as-is (or `null` when empty).

### `api.conversationItems.list(…)`

`GET /conversations/{conversationId}/items` · [docs](<https://developer.gladly.com/rest/#operation/getConversationItems>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `string` | yes |

Returns `{ id: string; customerId: string; conversationId?: string; timestamp: string; initiator?: { id?: string; type?: string }; content: unknown }[]`.

### `api.replies.create(…)`

`POST /conversation-items/{itemId}/reply` · [docs](<https://developer.gladly.com/rest/#operation/replyToMessage>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | `string` | yes | The conversation item replied to. |
| `content` | body | `{ type: string; body: string; bodyPlain?: string }` | yes | type EMAIL, CHAT\_MESSAGE, FACEBOOK\_MESSAGE, INSTAGRAM\_DIRECT, SMS or WHATSAPP; body the text (HTML for EMAIL). |

Returns provider response as-is (or `null` when empty).

### `api.notes.create(…)`

`POST /conversations/{conversationId}/notes` · [docs](<https://developer.gladly.com/rest/#operation/addNoteToConversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `string` | yes |  |
| `content` | body | `{ body: string }` | yes | body: plain text or rich content. |

Returns provider response as-is (or `null` when empty).

### `api.customers.search(…)`

`GET /customer-profiles` · [docs](<https://developer.gladly.com/rest/#operation/findCustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `phoneNumber` | query | `string` | no | E.164. |
| `externalCustomerId` | query | `string` | no |  |

Require at least one set: `email`; or `phoneNumber`; or `externalCustomerId`.

Returns `{ id: string; name?: string; emails?: { original: string; primary?: boolean }[]; phones?: { original: string; primary?: boolean }[]; createdAt?: string; updatedAt?: string }[]`.

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://developer.gladly.com/rest/#operation/getInboxes>)

Returns `{ id: string; name?: string; disabled?: boolean }[]`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/gladly`.
