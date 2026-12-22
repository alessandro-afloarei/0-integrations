# Freshdesk

Generated from [`src/catalogue/freshdesk.ts`](../../src/catalogue/freshdesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.freshdesk.com/api/#authentication>
- Import: `import { freshdesk } from '0-integrations/catalogue/freshdesk'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}.freshdesk.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{token}` and password `X`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domain` | Freshdesk domain | the user | The part before .freshdesk.com in your helpdesk's address; a custom domain (CNAME) does not reach the API. |
| `apiKey` | API key | the user, secret | Your API key, under Profile settings, below the change password section. What it can do follows your agent role. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developers.freshdesk.com/api/#list_all_tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`new_and_my_open`, `watching`, `spam`, `deleted`) | no |  |
| `requester_id` | query | `number` | no |  |
| `email` | query | `string` | no |  |
| `company_id` | query | `number` | no |  |
| `updated_since` | query | `string` | no | An ISO 8601 time. Without it, only tickets created in the past 30 days are listed; a list stops at 300 pages. |
| `order_by` | query | `string` (`created_at`, `due_by`, `updated_at`, `status`) | no |  |
| `order_type` | query | `string` (`asc`, `desc`) | no |  |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.tickets.search(…)`

`GET /search/tickets` · [docs](<https://developers.freshdesk.com/api/#filter_tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes | Ticket fields in double quotes, up to 512 characters: "priority:3 AND status:2". |

Yields `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{id}` · [docs](<https://developers.freshdesk.com/api/#view_a_ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `number` | yes |

Returns `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developers.freshdesk.com/api/#create_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requester_id` | body | `number` | no |  |
| `email` | body | `string` | no | The requester's email address; a new one is added as a contact. |
| `facebook_id` | body | `string` | no |  |
| `phone` | body | `string` | no | With a phone and no email, `name` is required. |
| `twitter_id` | body | `string` | no |  |
| `unique_external_id` | body | `string` | no |  |
| `name` | body | `string` | no | The requester's name. |
| `subject` | body | `string` | no |  |
| `description` | body | `string` | no | The ticket's HTML content. |
| `status` | body | `number` | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | `number` | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `type` | body | `string` | no |  |
| `responder_id` | body | `number` | no | The agent it is assigned to. |
| `group_id` | body | `number` | no |  |
| `tags` | body | `string[]` | no |  |
| `custom_fields` | body | `unknown` | no | Custom field names and values. |

Require at least one set: `requester_id`; or `email`; or `facebook_id`; or `phone`; or `twitter_id`; or `unique_external_id`.

Returns `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

### `api.tickets.update(…)`

`PUT /tickets/{id}` · [docs](<https://developers.freshdesk.com/api/#update_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `requester_id` | body | `number` | no |  |
| `email` | body | `string` | no | The requester's email address; a new one is added as a contact. |
| `facebook_id` | body | `string` | no |  |
| `phone` | body | `string` | no | With a phone and no email, `name` is required. |
| `twitter_id` | body | `string` | no |  |
| `unique_external_id` | body | `string` | no |  |
| `name` | body | `string` | no | The requester's name. |
| `subject` | body | `string` | no |  |
| `description` | body | `string` | no | The ticket's HTML content. |
| `status` | body | `number` | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | `number` | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `type` | body | `string` | no |  |
| `responder_id` | body | `number` | no | The agent it is assigned to. |
| `group_id` | body | `number` | no |  |
| `tags` | body | `string[]` | no |  |
| `custom_fields` | body | `unknown` | no | Custom field names and values. |

Returns `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

### `api.conversations.list(…)`

`GET /tickets/{id}/conversations` · [docs](<https://developers.freshdesk.com/api/#list_all_ticket_notes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.conversations.create(…)`

`POST /tickets/{id}/reply` · [docs](<https://developers.freshdesk.com/api/#reply_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `body` | body | `string` | no | The content, in HTML. |
| `structured_body` | body | `unknown` | no | For a web chat or mobile SDK ticket, in place of `body`: { body\_contents: \[...\] }. |
| `from_email` | body | `string` | no | The support address it is sent from. |
| `cc_emails` | body | `string[]` | no |  |
| `bcc_emails` | body | `string[]` | no |  |

Require at least one set: `body`; or `structured_body`.

Returns `{ id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string }`.

### `api.notes.create(…)`

`POST /tickets/{ticket_id}/notes` · [docs](<https://developers.freshdesk.com/api/#add_note_to_a_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | `number` | yes |  |
| `body` | body | `string` | no | The content, in HTML. |
| `structured_body` | body | `unknown` | no | For a web chat or mobile SDK ticket, in place of `body`: { body\_contents: \[...\] }. |
| `private` | body | `boolean` | no | True by default; false makes a public note the requester sees. |
| `notify_emails` | body | `string[]` | no | Agents or users to notify about the note. |

Require at least one set: `body`; or `structured_body`.

Returns `{ id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.freshdesk.com/api/#list_all_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `mobile` | query | `string` | no |  |
| `phone` | query | `string` | no |  |
| `company_id` | query | `number` | no |  |
| `state` | query | `string` (`blocked`, `deleted`, `unverified`, `verified`) | no |  |
| `updated_since` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; name?: string; email?: string; phone?: string; mobile?: string; company_id?: number; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.contacts.search(…)`

`GET /contacts/autocomplete` · [docs](<https://developers.freshdesk.com/api/#search_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | `string` | yes | The start of a word of the contact's name. |

Returns `{ id: number; name?: string }[]`.
