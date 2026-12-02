# HelpCrunch

Generated from [`src/catalogue/helpcrunch.ts`](../../src/catalogue/helpcrunch.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.helpcrunch.com/en/rest-api-v1/api-setup-v1>
- Id: `helpcrunch`, imported from `0-integrations/catalogue/helpcrunch`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.helpcrunch.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Your API key from Settings, Developers, Public API (not the Legacy API Key). It never expires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.chats.list(…)`

`GET /chats` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-chats-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string, one of `chats.createdAt`, `chats.lastCustomerMessageAt`, `chats.lastMessageAt`, `chats.closedAt` | no |  |
| `order` | query | a string, one of `asc`, `desc` | no |  |
| `limit` | query | an integer | no | 100 by default, at most 100. |

Yields each record: an object with `id` (an integer), `status?` (a string), `createdAt?` (a string), `closedAt?` (a string), `lastMessageAt?` (a string), `customer?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `assignee?` (an object with `id?` (an integer), `name?` (a string)), `department?` (an object with `id?` (an integer), `name?` (a string)).

Paged (`offset`), read with `for await`.

### `api.chats.search(…)`

`POST /chats/search` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/search-chats-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | a list, each an object with `field` (a string), `operator` (a string), `value` (any JSON value) | no |  |
| `comparison` | body | a string, one of `AND`, `OR` | no |  |
| `sort` | body | a string | no |  |
| `order` | body | a string | no | ASC or DESC; the examples use either case. |
| `limit` | body | an integer | no | 100 by default. |

Yields each record: an object with `id` (an integer), `status?` (a string), `createdAt?` (a string), `closedAt?` (a string), `lastMessageAt?` (a string), `customer?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `assignee?` (an object with `id?` (an integer), `name?` (a string)), `department?` (an object with `id?` (an integer), `name?` (a string)).

Paged (`offset`), read with `for await`.

### `api.chats.get(…)`

`GET /chats/{chat_id}` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-chat-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `chat_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `createdAt?` (a string), `closedAt?` (a string), `lastMessageAt?` (a string), `customer?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `assignee?` (an object with `id?` (an integer), `name?` (a string)), `department?` (an object with `id?` (an integer), `name?` (a string)), or `null` when it is not found.

### `api.chats.create(…)`

`POST /chats` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/create-chat-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | an integer | yes |  |
| `application` | body | an integer | yes | An id from applications.list. |
| `assignee` | body | an integer | no |  |
| `department` | body | an integer | no |  |

Returns an object with `id` (an integer), `status?` (a string), `createdAt?` (a string), `closedAt?` (a string), `lastMessageAt?` (a string), `customer?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `assignee?` (an object with `id?` (an integer), `name?` (a string)), `department?` (an object with `id?` (an integer), `name?` (a string)).

### `api.chats.update(…)`

`PUT /chats/status` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/update-chat-status-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | an integer | yes |  |
| `status` | body | a string, one of `new`, `opened`, `pending`, `on hold`, `no communication`, `closed` | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `createdAt?` (a string), `closedAt?` (a string), `lastMessageAt?` (a string), `customer?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `assignee?` (an object with `id?` (an integer), `name?` (a string)), `department?` (an object with `id?` (an integer), `name?` (a string)).

### `api.messages.list(…)`

`GET /chats/{chat_id}/messages` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-messages-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `chat_id` | path | an integer | yes |  |
| `limit` | query | an integer | no | 100 by default, at most 100. |

Yields each record: an object with `id` (an integer), `type?` (a string), `text?` (a string), `from?` (a string), `chat?` (an integer), `read?` (a boolean), `createdAt?` (a string), `agent?` (an object with `id?` (an integer), `name?` (a string)).

Paged (`offset`), read with `for await`.

### `api.messages.create(…)`

`POST /messages` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/create-message-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `chat` | body | an integer | yes |  |
| `text` | body | a string | yes |  |
| `markdownText` | body | a string | no |  |
| `agent` | body | an integer | yes | The agent who sends it. |
| `type` | body | a string, one of `message`, `private` | yes | `private` keeps the message an internal note, visible to agents only. |

Returns an object with `id` (an integer), `type?` (a string), `text?` (a string), `from?` (a string), `chat?` (an integer), `read?` (a boolean), `createdAt?` (a string), `agent?` (an object with `id?` (an integer), `name?` (a string)).

### `api.applications.list(…)`

`GET /applications` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-applications-v1>)

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `type?` (a string), `active?` (a boolean)).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/get-customers-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string, one of `customers.firstSeen`, `customers.lastSeen` | no |  |
| `order` | query | a string, one of `asc`, `desc` | no |  |
| `limit` | query | an integer | no | 100 by default, at most 100. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `userId?` (a string), `company?` (a string), `phone?` (a string), `firstSeen?` (a string), `lastSeen?` (a string).

Paged (`offset`), read with `for await`.

### `api.customers.search(…)`

`POST /customers/search` · [docs](<https://docs.helpcrunch.com/en/rest-api-v1/search-customers-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | a list, each an object with `field` (a string), `operator` (a string), `value` (any JSON value) | no |  |
| `comparison` | body | a string, one of `AND`, `OR` | no |  |
| `sort` | body | a string | no |  |
| `order` | body | a string | no | ASC or DESC; the examples use either case. |
| `limit` | body | an integer | no | 100 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `userId?` (a string), `company?` (a string), `phone?` (a string), `firstSeen?` (a string), `lastSeen?` (a string).

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-helpcrunch-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/helpcrunch`.
