# Atlas

Generated from [`src/catalogue/atlas.ts`](../../src/catalogue/atlas.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.atlas.so/reference/getting-started-with-your-api>
- Import: `import { atlas } from '0-integrations/catalogue/atlas'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlas.so`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An admin creates it under App Configuration, Data, API \& webhooks. API access is part of Atlas's paid plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /v1/conversations` · [docs](<https://developers.atlas.so/reference/list_conversations_v1_conversations_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | `integer` | no | 0 by default. |
| `limit` | query | `integer` | no | 20 by default. |
| `status` | query | `string` (`OPEN`, `SNOOZED`, `CLOSED`, `PENDING`) | no |  |
| `assignedAgentId` | query | `string` | no |  |
| `customerId` | query | `string` | no |  |
| `startDate` | query | `string` | no |  |
| `endDate` | query | `string` | no |  |

Returns `{ data: { id: string; customerId: string; number?: integer; subject?: string; status?: string; priority?: string; createdAt: string; closedAt?: string }[]; total?: integer; cursor?: integer; limit?: integer }`.

### `api.conversations.get(…)`

`GET /v1/conversations/{id}` · [docs](<https://developers.atlas.so/reference/get_conversation_v1_conversations__id__get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; customerId: string; number?: integer; subject?: string; status?: string; priority?: string; createdAt: string; closedAt?: string }`.

### `api.conversations.update(…)`

`POST /v1/conversations/{id}` · [docs](<https://developers.atlas.so/reference/patch_conversation_v1_conversations__id__post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `subject` | body | `string` | no |  |
| `status` | body | `string` (`OPEN`, `SNOOZED`, `CLOSED`, `PENDING`) | no |  |
| `priority` | body | `string` (`NO_PRIORITY`, `LOW`, `MEDIUM`, `HIGH`, `URGENT`) | no |  |
| `assignedAgentId` | body | `string` | no | An agent's id, as GET /v1/users lists them. |
| `snoozedUntil` | body | `string` | no |  |

Returns `{ id: string; customerId: string; number?: integer; subject?: string; status?: string; priority?: string; createdAt: string; closedAt?: string }`.

### `api.messages.list(…)`

`GET /v1/conversations/{id}/messages` · [docs](<https://developers.atlas.so/reference/list_conversation_messages_v1_conversations__id__messages_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `cursor` | query | `integer` | no | 0 by default. |
| `limit` | query | `integer` | no | 20 by default. |

Returns `{ data: { id: integer; side: string; type: string; sentAt: string; text: unknown; channel?: string }[]; total?: integer; cursor?: integer; limit?: integer }`.

### `api.messages.create(…)`

`POST /v1/conversations/{id}/messages` · [docs](<https://developers.atlas.so/reference/send_message_v1_conversations__id__messages_post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `text` | body | `string` | yes |  |
| `agentId` | body | `string` | yes | The sending agent's id, as GET /v1/users lists them. |
| `channel` | body | `string` | no | CHAT by default. |

Returns `{ id: integer; side: string; type: string; sentAt: string; text: unknown; channel?: string }`.

### `api.customers.list(…)`

`GET /v1/customers` · [docs](<https://developers.atlas.so/reference/list_api_v1_customers_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | `integer` | no | 0 by default. |
| `limit` | query | `integer` | no | 20 by default. |

Returns `{ data: { id: string; firstName?: string; lastName?: string; email?: string; phoneNumber?: string; companyId?: string; externalUserId?: string; createdAt: string }[]; total?: integer; cursor?: integer; limit?: integer }`.
