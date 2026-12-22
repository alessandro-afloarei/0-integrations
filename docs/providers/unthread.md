# Unthread

Generated from [`src/catalogue/unthread.ts`](../../src/catalogue/unthread.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.unthread.io/docs/api-reference>
- Import: `import { unthread } from '0-integrations/catalogue/unthread'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.unthread.io/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Service account API key | the user, secret | A service account's key: project-scoped from Setup \> Service Accounts, or tenant-wide from Workspace Settings \> Service Accounts (platform admins and owners). It has the permissions you give the service account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`POST /conversations/list` · [docs](<https://docs.unthread.io/docs/api-reference#list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | body | `unknown` | no | A list of `{ field, operator, value }` filters. |
| `order` | body | `string[]` | no |  |
| `descending` | body | `boolean` | no |  |
| `limit` | body | `number` | no | At most 100 a page. |

Yields `{ id: string; friendlyId?: number; title?: string; status?: string; customerId?: string; priority?: number; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversationId}` · [docs](<https://docs.unthread.io/docs/api-reference#get-conversation-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `string` | yes |

Returns `{ id: string; friendlyId?: number; title?: string; status?: string; customerId?: string; priority?: number; createdAt?: string; updatedAt?: string }`.

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://docs.unthread.io/docs/api-reference#create-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `string` (`triage`, `email`, `slack`) | yes | `slack` talks to the customer in Slack, `email` by email replies; `triage` is internal only. |
| `markdown` | body | `string` | yes |  |
| `status` | body | `string` (`open`, `in_progress`, `on_hold`, `closed`) | yes |  |
| `channelId` | body | `string` | no | For `slack`: the channel; without it, a DM through the Unthread app. |
| `triageChannelId` | body | `string` | no | Required when `type` is `triage`. |
| `emailInboxId` | body | `string` | no | Required when `type` is `email`. |
| `onBehalfOf` | body | `{ email?: string; name?: string; id?: string }` | no | Required when `type` is `email`: the end user, by `email` or `id`. |
| `title` | body | `string` | no |  |
| `priority` | body | `integer` | no | 3, 5, 7 or 9. |
| `assignedToUserId` | body | `string` | no |  |
| `customerId` | body | `string` | no |  |
| `notes` | body | `string` | no |  |

Returns `{ id: string; friendlyId?: number; title?: string; status?: string; customerId?: string; priority?: number; createdAt?: string; updatedAt?: string }`.

### `api.conversations.update(…)`

`PATCH /conversations/{conversationId}` · [docs](<https://docs.unthread.io/docs/api-reference#update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `string` | yes |  |
| `status` | body | `string` (`open`, `in_progress`, `on_hold`, `closed`) | no |  |
| `subStatusId` | body | `string` | no |  |
| `title` | body | `string` | no |  |
| `priority` | body | `integer` | no | 3, 5, 7 or 9. |
| `assignedToUserId` | body | `string` | no |  |
| `customerId` | body | `string` | no |  |
| `notes` | body | `string` | no |  |

Returns `{ id: string; friendlyId?: number; title?: string; status?: string; customerId?: string; priority?: number; createdAt?: string; updatedAt?: string }`.

### `api.messages.list(…)`

`POST /conversations/{conversationId}/messages/list` · [docs](<https://docs.unthread.io/docs/api-reference#list-messages-for-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `string` | yes |  |
| `where` | body | `unknown` | no | A list of `{ field, operator, value }` filters. |
| `order` | body | `string[]` | no |  |
| `descending` | body | `boolean` | no |  |
| `limit` | body | `number` | no | At most 100 a page. |

Yields `{ id: string; ts?: string; text?: unknown; userId?: string; conversationId?: string; threadTs?: string; timestamp?: string }`.

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /conversations/{conversationId}/messages` · [docs](<https://docs.unthread.io/docs/api-reference#create-message-in-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `string` | yes |  |
| `body` | body | `{ type: string; value: string }` | yes | `type` is `html` or `markdown`. Unthread also takes `blocks`, which this entry does not declare. |
| `isPrivateNote` | body | `boolean` | no | Email and in-app chat conversations: a private note in the Slack thread, not sent to the customer. |
| `triageThreadTs` | body | `string` | no | Posts to that triage thread instead of sending to the customer. |

Returns provider response as-is (or `null` when empty).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-unthread-signature`.
Deduped on body `eventId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/unthread`.
