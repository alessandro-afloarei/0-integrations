# Groove

Generated from [`src/catalogue/groove.ts`](../../src/catalogue/groove.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.groovehq.com/docs>
- Import: `import { groove } from '0-integrations/catalogue/groove'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.groovehq.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Private access token | the user, secret | Your account's private access token, in the API section of the account settings; only an admin can see it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assignee` | query | `string` | no | An agent's email, or unassigned. |
| `customer` | query | `string` | no | A customer's email or id. |
| `state` | query | `string` (`unread`, `opened`, `pending`, `closed`, `spam`) | no |  |
| `folder` | query | `integer` | no |  |
| `per_page` | query | `integer` | no | 25 by default, at most 50. |

Yields `{ number: integer; title?: unknown; summary?: string; priority?: unknown; tags?: string[]; href?: string; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticket_number}` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_number` | path | `integer` | yes |

Returns `{ ticket: { number: integer; title?: unknown; summary?: string; priority?: unknown; tags?: string[]; href?: string; created_at?: string; updated_at?: string } }`.

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `body` | body | `string` | yes | The first message. |
| `from` | body | `string` | yes | The email of the agent or customer who sent it. |
| `to` | body | `string` | yes | The email of the customer or mailbox it is addressed to. |
| `mailbox` | body | `string` | no | A mailbox's email or id; the primary mailbox by default. |
| `assignee` | body | `string` | no | An agent's email. |
| `subject` | body | `string` | no |  |
| `state` | body | `string` (`unread`, `opened`, `pending`, `closed`) | no |  |
| `tags` | body | `string[]` | no |  |
| `note` | body | `boolean` | no | true adds it as a private note. |
| `send_copy_to_customer` | body | `boolean` | no | true emails it to the customer; false by default. |
| `skip_notifications` | body | `boolean` | no | true skips every agent notification. |

Returns `{ ticket: { number: integer; title?: unknown; summary?: string; priority?: unknown; tags?: string[]; href?: string; created_at?: string; updated_at?: string } }`.

### `api.tickets.update(…)`

`PUT /tickets/{ticket_number}/state` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_number` | path | `integer` | yes |
| `state` | body | `string` (`unread`, `opened`, `pending`, `closed`) | yes |

Returns provider response as-is (or `null` when empty).

### `api.messages.list(…)`

`GET /tickets/{ticket_number}/messages` · [docs](<https://www.groovehq.com/docs/messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | `integer` | yes |  |
| `per_page` | query | `integer` | no | 25 by default, at most 50. |

Yields `{ href?: string; note?: boolean; body?: unknown; plain_text_body?: unknown; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.messages.create(…)`

`POST /tickets/{ticket_number}/messages` · [docs](<https://www.groovehq.com/docs/messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | `integer` | yes |  |
| `body` | body | `string` | yes |  |
| `skip_unread_ticket` | body | `boolean` | no | true keeps the ticket from turning unread. |
| `note` | body | `boolean` | no | true adds it as a private note. |
| `send_copy_to_customer` | body | `boolean` | no | true emails it to the customer; false by default. |
| `skip_notifications` | body | `boolean` | no | true skips every agent notification. |

Returns `{ message: { href?: string; note?: boolean; body?: unknown; plain_text_body?: unknown; created_at?: string; updated_at?: string } }`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://www.groovehq.com/docs/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 25 by default, at most 50. |

Yields `{ email?: string; name?: string; company_name?: string; phone_number?: string; title?: string; href?: string }`.

Paged (`page`), read with `for await`.
