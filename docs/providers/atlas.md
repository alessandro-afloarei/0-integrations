# Atlas

Generated from [`src/catalogue/atlas.ts`](../../src/catalogue/atlas.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.atlas.so/reference/getting-started-with-your-api>
- Id: `atlas`, imported from `0-integrations/catalogue/atlas`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlas.so`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An admin creates it under App Configuration, Data, API \& webhooks. API access is part of Atlas's paid plan. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /v1/conversations` · [docs](<https://developers.atlas.so/reference/list_conversations_v1_conversations_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | an integer | no | 0 by default. |
| `limit` | query | an integer | no | 20 by default. |
| `status` | query | a string, one of `OPEN`, `SNOOZED`, `CLOSED`, `PENDING` | no |  |
| `assignedAgentId` | query | a string | no |  |
| `customerId` | query | a string | no |  |
| `startDate` | query | a string | no |  |
| `endDate` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `customerId` (a string), `number?` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `createdAt` (a string), `closedAt?` (a string)), `total?` (an integer), `cursor?` (an integer), `limit?` (an integer).

### `api.conversations.get(…)`

`GET /v1/conversations/{id}` · [docs](<https://developers.atlas.so/reference/get_conversation_v1_conversations__id__get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `customerId` (a string), `number?` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `createdAt` (a string), `closedAt?` (a string).

### `api.conversations.update(…)`

`POST /v1/conversations/{id}` · [docs](<https://developers.atlas.so/reference/patch_conversation_v1_conversations__id__post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `subject` | body | a string | no |  |
| `status` | body | a string, one of `OPEN`, `SNOOZED`, `CLOSED`, `PENDING` | no |  |
| `priority` | body | a string, one of `NO_PRIORITY`, `LOW`, `MEDIUM`, `HIGH`, `URGENT` | no |  |
| `assignedAgentId` | body | a string | no | An agent's id, as GET /v1/users lists them. |
| `snoozedUntil` | body | a string | no |  |

Returns an object with `id` (a string), `customerId` (a string), `number?` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `createdAt` (a string), `closedAt?` (a string).

### `api.messages.list(…)`

`GET /v1/conversations/{id}/messages` · [docs](<https://developers.atlas.so/reference/list_conversation_messages_v1_conversations__id__messages_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `cursor` | query | an integer | no | 0 by default. |
| `limit` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `side` (a string), `type` (a string), `sentAt` (a string), `text` (any JSON value), `channel?` (a string)), `total?` (an integer), `cursor?` (an integer), `limit?` (an integer).

### `api.messages.create(…)`

`POST /v1/conversations/{id}/messages` · [docs](<https://developers.atlas.so/reference/send_message_v1_conversations__id__messages_post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `text` | body | a string | yes |  |
| `agentId` | body | a string | yes | The sending agent's id, as GET /v1/users lists them. |
| `channel` | body | a string | no | CHAT by default. |

Returns an object with `id` (an integer), `side` (a string), `type` (a string), `sentAt` (a string), `text` (any JSON value), `channel?` (a string).

### `api.customers.list(…)`

`GET /v1/customers` · [docs](<https://developers.atlas.so/reference/list_api_v1_customers_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | an integer | no | 0 by default. |
| `limit` | query | an integer | no | 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `phoneNumber?` (a string), `companyId?` (a string), `externalUserId?` (a string), `createdAt` (a string)), `total?` (an integer), `cursor?` (an integer), `limit?` (an integer).
