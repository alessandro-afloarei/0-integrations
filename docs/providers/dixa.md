# Dixa

Generated from [`src/catalogue/dixa.ts`](../../src/catalogue/dixa.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.dixa.io/openapi/dixa-api/v1/organization/getorganization>
- Import: `import { dixa } from '0-integrations/catalogue/dixa'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://dev.dixa.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | Only a Dixa administrator can make one: Settings \> Integrations \> API Tokens \> Add API token, with "Dixa API" as the API version; creating conversations, messages and notes needs the conversation.reply permission. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.search(…)`

`POST /v1/search/conversations` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/conversations/postsearchconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageLimit` | query | `integer` | no | Results per page. |
| `query` | body | `{ value: string; exactMatch?: boolean }` | no | The text to find. |
| `filters` | body | `unknown` | no | A strategy and its conditions (tags, custom attributes and others), as the page shows. |

Yields `{ id: integer; highlights?: unknown }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /v1/conversations/{conversationId}` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/conversations/getconversationsconversationid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Returns `{ data: { id: integer; requesterId: string; channel: string; createdAt: string; state?: string; direction?: string; subject?: string; assignment?: { agentId?: string; assignedAt?: string } } }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /v1/conversations` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/conversations/postconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requesterId` | body | `string` | yes | The end user's id. |
| `_type` | body | `string` | no | The channel: Email, ContactForm, Sms or Whatsapp; each needs its own fields. |
| `emailIntegrationId` | body | `string` | no | Required for Email and ContactForm. |
| `subject` | body | `string` | no | Required for Email and ContactForm. |
| `contactEndpointId` | body | `string` | no | Required for Sms and Whatsapp: the provisioned phone number. |
| `message` | body | `unknown` | yes | Required: Inbound (content) from the end user, or Outbound (content, agentId) to the customer; for Whatsapp, agentId and a template. |
| `language` | body | `string` | no |  |

Returns `{ data: { id: integer } }`.

### `api.messages.list(…)`

`GET /v1/conversations/{conversationId}/messages` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/messages/getconversationsconversationidmessages>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Returns `{ data: { id: string; authorId: string; createdAt: string; externalId?: string; attributes: unknown }[] }`.

### `api.messages.create(…)`

`POST /v1/conversations/{conversationId}/messages` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/messages/postconversationsconversationidmessages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `integer` | yes |  |
| `content` | body | `{ value: string; _type?: string }` | yes | value, and \_type Html, Markdown or Text. |
| `agentId` | body | `string` | yes | The agent who sends it to the customer. |
| `_type` | body | `"Outbound"` | no |  |
| `cc` | body | `string[]` | no |  |
| `bcc` | body | `string[]` | no |  |

Returns `{ data: { messageId?: string; direction: string; authorId: string; createdAt?: string; content: unknown } }`.

### `api.notes.create(…)`

`POST /v1/conversations/{conversationId}/notes` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/internal-notes/postconversationsconversationidnotes>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |
| `message` | body | `string` | yes |

Returns `{ data: { id: string; authorId: string; createdAt: string; csid: integer; message: string } }`.

### `api.endUsers.list(…)`

`GET /v1/endusers` · [docs](<https://docs.dixa.io/openapi/dixa-api/v1/end-users/getendusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageLimit` | query | `integer` | no | Results per page. |
| `email` | query | `string` | no | Not with phone: the two together are an error. |
| `phone` | query | `string` | no | Not with email: the two together are an error. |
| `externalId` | query | `string` | no |  |

Yields `{ id: string; createdAt: string; displayName?: string; email?: string; phoneNumber?: string; firstName?: string; lastName?: string; externalId?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-dixa-signature`, any `v1` piece (secret hex-decoded).
Timestamp in `t` piece (signed, age unchecked).
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/dixa`.
