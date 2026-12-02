# Dixa

Generated from [`src/catalogue/dixa.ts`](../../src/catalogue/dixa.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `dixa`, imported from `0-integrations/catalogue/dixa`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.dixa.io/openapi/dixa-api/v1/organization/getorganization
- Base URL: `https://dev.dixa.io`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | Only a Dixa administrator can make one: Settings > Integrations > API Tokens > Add API token, with "Dixa API" as the API version; creating conversations, messages and notes needs the conversation.reply permission. |

```ts
import { dixa } from '0-integrations/catalogue/dixa';

// In integrations({ ... }):
entries: [dixa],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/dixa.
const api = await app.open(dixa, connectionId, owner);
const answer = await api?.conversations.search();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.search`

`POST /v1/search/conversations` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/conversations/postsearchconversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageLimit` | query | an integer | no | Results per page. |
| `query` | body | an object with `value` (a string), `exactMatch?` (a boolean) | no | The text to find. |
| `filters` | body | any JSON value | no | A strategy and its conditions (tags, custom attributes and others), as the page shows. |

Returns an object with `data` (a list, each an object with `id` (an integer), `highlights?` (any JSON value)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `conversations.get`

`GET /v1/conversations/{conversationId}` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/conversations/getconversationsconversationid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `requesterId` (a string), `channel` (a string), `createdAt` (a string), `state?` (a string), `direction?` (a string), `subject?` (a string), `assignment?` (an object with `agentId?` (a string), `assignedAt?` (a string))), or null when it is not found.

### `conversations.create`

`POST /v1/conversations` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/conversations/postconversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requesterId` | body | a string | yes | The end user's id. |
| `_type` | body | a string | no | The channel: Email, ContactForm, Sms or Whatsapp; each needs its own fields. |
| `emailIntegrationId` | body | a string | no | Required for Email and ContactForm. |
| `subject` | body | a string | no | Required for Email and ContactForm. |
| `contactEndpointId` | body | a string | no | Required for Sms and Whatsapp: the provisioned phone number. |
| `message` | body | any JSON value | yes | Required: Inbound (content) from the end user, or Outbound (content, agentId) to the customer; for Whatsapp, agentId and a template. |
| `language` | body | a string | no |  |

Returns an object with `data` (an object with `id` (an integer)).

### `messages.list`

`GET /v1/conversations/{conversationId}/messages` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/messages/getconversationsconversationidmessages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `authorId` (a string), `createdAt` (a string), `externalId?` (a string), `attributes` (any JSON value)).

### `messages.create`

`POST /v1/conversations/{conversationId}/messages` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/messages/postconversationsconversationidmessages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `content` | body | an object with `value` (a string), `_type?` (a string) | yes | value, and _type Html, Markdown or Text. |
| `agentId` | body | a string | yes | The agent who sends it to the customer. |
| `_type` | body | `Outbound` | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |

Returns an object with `data` (an object with `messageId?` (a string), `direction` (a string), `authorId` (a string), `createdAt?` (a string), `content` (any JSON value)).

### `notes.create`

`POST /v1/conversations/{conversationId}/notes` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/internal-notes/postconversationsconversationidnotes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `message` | body | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `authorId` (a string), `createdAt` (a string), `csid` (an integer), `message` (a string)).

### `endUsers.list`

`GET /v1/endusers` · [docs](https://docs.dixa.io/openapi/dixa-api/v1/end-users/getendusers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageLimit` | query | an integer | no | Results per page. |
| `email` | query | a string | no | Not with phone: the two together are an error. |
| `phone` | query | a string | no | Not with email: the two together are an error. |
| `externalId` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `createdAt` (a string), `displayName?` (a string), `email?` (a string), `phoneNumber?` (a string), `firstName?` (a string), `lastName?` (a string), `externalId?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-dixa-signature` header, any of its `v1` pieces; the key is the secret's hex decoding.
The timestamp, in the `t` piece, is signed, its age not compared.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/dixa` once `webhooks: { secrets: { dixa: secret } }` holds the secret.
