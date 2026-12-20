# HelpCrunch

Generated from [`src/catalogue/helpcrunch.ts`](../../src/catalogue/helpcrunch.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.helpcrunch.com/en/rest-api-v1/api-setup-v1>
- Import: `import { helpcrunch } from '0-integrations/catalogue/helpcrunch'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.helpcrunch.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Your API key from Settings, Developers, Public API (not the Legacy API Key). It never expires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.chats.list(…)`

`GET /chats` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-chats-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` (`chats.createdAt`, `chats.lastCustomerMessageAt`, `chats.lastMessageAt`, `chats.closedAt`) | no |  |
| `order` | query | `string` (`asc`, `desc`) | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ id: integer; status?: string; createdAt?: string; closedAt?: string; lastMessageAt?: string; customer?: { id?: integer; name?: string; email?: string }; assignee?: { id?: integer; name?: string }; department?: { id?: integer; name?: string } }`.

Paged (`offset`), read with `for await`.

### `api.chats.search(…)`

`POST /chats/search` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/search-chats-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ field: string; operator: string; value: unknown }[]` | no |  |
| `comparison` | body | `string` (`AND`, `OR`) | no |  |
| `sort` | body | `string` | no |  |
| `order` | body | `string` | no | ASC or DESC; the examples use either case. |
| `limit` | body | `integer` | no | 100 by default. |

Yields `{ id: integer; status?: string; createdAt?: string; closedAt?: string; lastMessageAt?: string; customer?: { id?: integer; name?: string; email?: string }; assignee?: { id?: integer; name?: string }; department?: { id?: integer; name?: string } }`.

Paged (`offset`), read with `for await`.

### `api.chats.get(…)`

`GET /chats/{chat_id}` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-chat-v1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `chat_id` | path | `integer` | yes |

Returns `{ id: integer; status?: string; createdAt?: string; closedAt?: string; lastMessageAt?: string; customer?: { id?: integer; name?: string; email?: string }; assignee?: { id?: integer; name?: string }; department?: { id?: integer; name?: string } }` (or `null` on 404).

### `api.chats.create(…)`

`POST /chats` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/create-chat-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | `integer` | yes |  |
| `application` | body | `integer` | yes | An id from applications.list. |
| `assignee` | body | `integer` | no |  |
| `department` | body | `integer` | no |  |

Returns `{ id: integer; status?: string; createdAt?: string; closedAt?: string; lastMessageAt?: string; customer?: { id?: integer; name?: string; email?: string }; assignee?: { id?: integer; name?: string }; department?: { id?: integer; name?: string } }`.

### `api.chats.update(…)`

`PUT /chats/status` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/update-chat-status-v1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `integer` | yes |
| `status` | body | `string` (`new`, `opened`, `pending`, `on hold`, `no communication`, `closed`) | yes |

Returns `{ id: integer; status?: string; createdAt?: string; closedAt?: string; lastMessageAt?: string; customer?: { id?: integer; name?: string; email?: string }; assignee?: { id?: integer; name?: string }; department?: { id?: integer; name?: string } }`.

### `api.messages.list(…)`

`GET /chats/{chat_id}/messages` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-messages-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `chat_id` | path | `integer` | yes |  |
| `limit` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ id: integer; type?: string; text?: string; from?: string; chat?: integer; read?: boolean; createdAt?: string; agent?: { id?: integer; name?: string } }`.

Paged (`offset`), read with `for await`.

### `api.messages.create(…)`

`POST /messages` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/create-message-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `chat` | body | `integer` | yes |  |
| `text` | body | `string` | yes |  |
| `markdownText` | body | `string` | no |  |
| `agent` | body | `integer` | yes | The agent who sends it. |
| `type` | body | `string` (`message`, `private`) | yes | `private` keeps the message an internal note, visible to agents only. |

Returns `{ id: integer; type?: string; text?: string; from?: string; chat?: integer; read?: boolean; createdAt?: string; agent?: { id?: integer; name?: string } }`.

### `api.applications.list(…)`

`GET /applications` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-applications-v1>)

Returns `{ data: { id: integer; name?: string; type?: string; active?: boolean }[] }`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-customers-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` (`customers.firstSeen`, `customers.lastSeen`) | no |  |
| `order` | query | `string` (`asc`, `desc`) | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ id: integer; name?: string; email?: string; userId?: string; company?: string; phone?: string; firstSeen?: string; lastSeen?: string }`.

Paged (`offset`), read with `for await`.

### `api.customers.search(…)`

`POST /customers/search` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/search-customers-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ field: string; operator: string; value: unknown }[]` | no |  |
| `comparison` | body | `string` (`AND`, `OR`) | no |  |
| `sort` | body | `string` | no |  |
| `order` | body | `string` | no | ASC or DESC; the examples use either case. |
| `limit` | body | `integer` | no | 100 by default. |

Yields `{ id: integer; name?: string; email?: string; userId?: string; company?: string; phone?: string; firstSeen?: string; lastSeen?: string }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA1 of the raw body (hex) in `x-helpcrunch-signature`.

Webhook endpoint: `<baseUrl>/webhooks/helpcrunch`.
