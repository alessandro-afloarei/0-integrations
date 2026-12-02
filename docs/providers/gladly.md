# Gladly

Generated from [`src/catalogue/gladly.ts`](../../src/catalogue/gladly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `gladly`, imported from `0-integrations/catalogue/gladly`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.gladly.com/rest/#section/Authentication
- Base URL: `https://{organization}.gladly.com/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `organization` | Gladly organization | the person |  |  | The first part of your Gladly address: example in https://example.gladly.com. A sandbox on gladly.qa cannot connect. |
| `email` | Agent email | the person |  |  | The email of the Gladly user the token belongs to. |
| `apiToken` | API token | the person, secret |  |  | For your own Gladly account: Gladly's terms license the service for your own internal use. A token of a user with the API User permission, under More settings > API Tokens. It can make any API request without restriction, deleting customers and sending email and SMS included. |

```ts
import { gladly } from '0-integrations/catalogue/gladly';

// In integrations({ ... }):
entries: [gladly],

// The person's form posts { secret: { apiToken }, values: { organization, email } } to https://app.example.com/api/integrations/connect/gladly.
const api = await app.open(gladly, connectionId, owner);
const answer = await api?.conversations.list({ customerId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /customers/{customerId}/conversations` · [docs](https://developer.gladly.com/rest/#operation/getConversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |

Returns a list, each an object with `id` (a string), `customerId` (a string), `inboxId` (a string), `status` (a string), `agentId?` (a string), `createdAt` (a string), `closedAt?` (a string).

### `conversations.get`

`GET /conversations/{conversationId}` · [docs](https://developer.gladly.com/rest/#operation/getConversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |

Returns an object with `id` (a string), `customerId` (a string), `inboxId` (a string), `status` (a string), `agentId?` (a string), `createdAt` (a string), `closedAt?` (a string), or null when it is not found.

### `conversations.update`

`PATCH /conversations/{conversationId}` · [docs](https://developer.gladly.com/rest/#operation/patchConversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |
| `assignee` | body | an object with `inboxId` (a string), `agentId?` (a string) | no | The inbox, and the agent in it. |
| `status` | body | an object with `value` (a string), `force?` (a boolean) | no | value CLOSED or OPEN (the entry does not check it); force closes one still waiting for a reply. |

Returns the answer as the provider sends it: the entry declares no shape.

### `conversationItems.list`

`GET /conversations/{conversationId}/items` · [docs](https://developer.gladly.com/rest/#operation/getConversationItems)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |

Returns a list, each an object with `id` (a string), `customerId` (a string), `conversationId?` (a string), `timestamp` (a string), `initiator?` (an object with `id?` (a string), `type?` (a string)), `content` (any JSON value).

### `replies.create`

`POST /conversation-items/{itemId}/reply` · [docs](https://developer.gladly.com/rest/#operation/replyToMessage)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemId` | path | a string | yes | The conversation item replied to. |
| `content` | body | an object with `type` (a string), `body` (a string), `bodyPlain?` (a string) | yes | type EMAIL, CHAT_MESSAGE, FACEBOOK_MESSAGE, INSTAGRAM_DIRECT, SMS or WHATSAPP; body the text (HTML for EMAIL). |

Returns the answer as the provider sends it: the entry declares no shape.

### `notes.create`

`POST /conversations/{conversationId}/notes` · [docs](https://developer.gladly.com/rest/#operation/addNoteToConversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |
| `content` | body | an object with `body` (a string) | yes | body: plain text or rich content. |

Returns the answer as the provider sends it: the entry declares no shape.

### `customers.search`

`GET /customer-profiles` · [docs](https://developer.gladly.com/rest/#operation/findCustomers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `phoneNumber` | query | a string | no | E.164. |
| `externalCustomerId` | query | a string | no |  |

Give every argument of at least one set: `email`; or `phoneNumber`; or `externalCustomerId`.

Returns a list, each an object with `id` (a string), `name?` (a string), `emails?` (a list, each an object with `original` (a string), `primary?` (a boolean)), `phones?` (a list, each an object with `original` (a string), `primary?` (a boolean)), `createdAt?` (a string), `updatedAt?` (a string).

### `inboxes.list`

`GET /inboxes` · [docs](https://developer.gladly.com/rest/#operation/getInboxes)

Returns a list, each an object with `id` (a string), `name?` (a string), `disabled?` (a boolean).

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/gladly` once `webhooks: { secrets: { gladly: secret } }` holds the secret.
