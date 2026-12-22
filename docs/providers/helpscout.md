# Help Scout

Generated from [`src/catalogue/helpscout.ts`](../../src/catalogue/helpscout.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.helpscout.com/mailbox-api/overview/authentication/>
- Import: `import { helpscout } from '0-integrations/catalogue/helpscout'`
- Categories: support, mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.helpscout.net`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.helpscout` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://secure.helpscout.net/authentication/authorizeClientApplication`; the code is exchanged at `https://api.helpscout.net/v2/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “An account on Help Scout's Free plan cannot connect: that plan does not include API access.”

- Redirect URI: `<baseUrl>/callback/helpscout`.
- Scopes: none.
- Refresh: `https://api.helpscout.net/v2/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /v2/conversations` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mailbox` | query | `string` | no | An inbox id, or several separated by commas. |
| `status` | query | `string` (`active`, `all`, `closed`, `open`, `pending`, `spam`) | no | active by default. |
| `query` | query | `string` | no |  |

Yields `{ id: integer; number?: integer; type?: string; status?: string; state?: string; subject?: string; mailboxId?: integer; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /v2/conversations/{conversationId}` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/get/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Returns `{ id: integer; number?: integer; type?: string; status?: string; state?: string; subject?: string; mailboxId?: integer; createdAt?: string }` (or `null` on 404).

### `api.inboxes.list(…)`

`GET /v2/mailboxes` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/inboxes/list/>)

Yields `{ id: integer; name?: string; slug?: string; email?: string; createdAt?: string; updatedAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.create(…)`

`POST /v2/conversations` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes |  |
| `type` | body | `string` (`chat`, `email`, `phone`) | yes |  |
| `mailboxId` | body | `integer` | yes |  |
| `status` | body | `string` (`active`, `closed`, `pending`) | yes |  |
| `customer` | body | `{ id?: integer; email?: string; firstName?: string; lastName?: string }` | yes |  |
| `threads` | body | `{ type: string; text?: string; customer?: { id?: integer; email?: string; firstName?: string; lastName?: string }; draft?: boolean }[]` | yes | At least one; each type is note, chat, phone, reply or customer. |
| `imported` | body | `boolean` | no | true sends no emails or notifications. |
| `autoReply` | body | `boolean` | no |  |
| `assignTo` | body | `integer` | no |  |
| `tags` | body | `string[]` | no |  |

Require at least one set: `customer.id`; or `customer.email`.

Returns `{ threadIds?: integer[] }`.

### `api.drafts.create(…)`

`POST /v2/conversations` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/create/#creating-a-draft-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes |  |
| `type` | body | `"email"` | yes |  |
| `mailboxId` | body | `integer` | yes |  |
| `status` | body | `string` (`active`, `closed`, `pending`) | yes |  |
| `customer` | body | `{ id?: integer; email?: string; firstName?: string; lastName?: string }` | yes |  |
| `threads` | body | `{ type: "reply"; draft: true; text: string; customer: { id?: integer; email?: string; firstName?: string; lastName?: string } }[]` | yes | Every thread is a reply and a draft: Help Scout sends a reply only when someone sends it; automatic workflows still run on new conversations. |
| `assignTo` | body | `integer` | no |  |
| `tags` | body | `string[]` | no |  |

Require at least one set: `customer.id`; or `customer.email`.

Returns `{ threadIds?: integer[] }`.

### `api.conversations.update(…)`

`PATCH /v2/conversations/{conversationId}` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/update/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `integer` | yes |  |
| `op` | body | `string` (`add`, `move`, `remove`, `replace`) | yes | replace for every path but /mailboxId (move) and un-assigning /assignTo (remove). |
| `path` | body | `string` (`/assignTo`, `/mailboxId`, `/primaryCustomer.id`, `/status`, `/subject`) | yes | The field changed. |
| `value` | body | `unknown` | no | A string for /subject, one for /status (active, closed, open or pending: the entry does not check the value), a number for an id. |

Returns provider response as-is (or `null` when empty).

### `api.threads.list(…)`

`GET /v2/conversations/{conversationId}/threads` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/list/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Yields `{ id: integer; type?: string; status?: string; state?: string; body?: unknown; createdAt?: string; createdBy?: { id?: integer; type?: string; email?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.threads.create(…)`

`POST /v2/conversations/{conversationId}/reply` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/reply/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `integer` | yes |  |
| `text` | body | `string` | yes |  |
| `customer` | body | `{ id?: integer }` | yes | The customer replied to. |
| `draft` | body | `boolean` | no | true creates a draft reply, which sends nothing. |
| `imported` | body | `boolean` | no | true sends no emails or notifications. |
| `status` | body | `string` (`active`, `closed`, `inbox_predefined`, `open`, `pending`) | no | The conversation's new status; without it the reply thread reactivates the conversation. |
| `assignTo` | body | `integer` | no |  |
| `cc` | body | `string[]` | no |  |
| `bcc` | body | `string[]` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.notes.create(…)`

`POST /v2/conversations/{conversationId}/notes` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/note/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `integer` | yes |  |
| `text` | body | `string` | yes |  |
| `imported` | body | `boolean` | no | true sends no emails or notifications. |
| `status` | body | `string` (`active`, `closed`, `inbox_predefined`, `open`, `pending`) | no | The conversation's new status. |

Returns provider response as-is (or `null` when empty).

### `api.customers.list(…)`

`GET /v3/customers` · [docs](<https://developer.helpscout.com/mailbox-api/endpoints/customers/list-v3/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | query | `string` | no |  |
| `lastName` | query | `string` | no |  |
| `email` | query | `string` | no |  |
| `createdSince` | query | `string` | no | A date: customers created after it. |
| `modifiedSince` | query | `string` | no | A date: customers modified after it. |

Yields `{ id: integer; firstName?: string; lastName?: string; organizationId?: integer; createdAt?: string; updatedAt?: string }`.

Paged (`nextUrl`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `modifiedSince`.

## Webhook

HMAC-SHA1 of the raw body (base64) in `x-helpscout-signature`.

Webhook endpoint: `<baseUrl>/webhooks/helpscout`.
