# Freshservice

Generated from [`src/catalogue/freshservice.ts`](../../src/catalogue/freshservice.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.freshservice.com/#authentication>
- Import: `import { freshservice } from '0-integrations/catalogue/freshservice'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}.freshservice.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{token}` and password `X`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domain` | Freshservice domain | the user | The part before .freshservice.com in your service desk's address; a custom domain (CNAME) does not reach the API. |
| `apiKey` | API key | the user, secret | Your API key, under Profile settings, below the change password section. What it can do follows your agent role. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://api.freshservice.com/#view_all_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`new_and_my_open`, `watching`, `spam`, `deleted`) | no |  |
| `requester_id` | query | `number` | no |  |
| `email` | query | `string` | no |  |
| `updated_since` | query | `string` | no | An ISO 8601 time. Without it, only tickets created in the past 30 days are listed. |
| `type` | query | `string` | no | Incident or Service Request. |
| `workspace_id` | query | `number` | no | Without it, the primary workspace; 0 lists every workspace. |
| `order_type` | query | `string` (`asc`, `desc`) | no |  |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.tickets.search(…)`

`GET /tickets/filter` · [docs](<https://api.freshservice.com/#filter_tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes | Ticket fields in double quotes, up to 512 characters: "priority:3 AND status:2". |

Yields `{ id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{id}` · [docs](<https://api.freshservice.com/#view_a_ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `number` | yes |

Returns `{ ticket: { id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://api.freshservice.com/#create_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `description` | body | `string` | yes | The ticket's HTML content. |
| `requester_id` | body | `number` | no |  |
| `email` | body | `string` | no | The requester's email address; a new one is added as a contact. |
| `phone` | body | `string` | no | With a phone and no email, `name` is required. |
| `name` | body | `string` | no | The requester's name. |
| `subject` | body | `string` | no |  |
| `status` | body | `number` | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | `number` | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `responder_id` | body | `number` | no | The agent it is assigned to. |
| `group_id` | body | `number` | no |  |
| `department_id` | body | `number` | no |  |
| `tags` | body | `string[]` | no | An update replaces the ticket's tags: send every tag that should stay. |
| `custom_fields` | body | `unknown` | no | Custom field names and values. |

Require at least one set: `requester_id`; or `email`; or `phone`.

Returns `{ ticket: { id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string } }`.

### `api.tickets.update(…)`

`PUT /tickets/{id}` · [docs](<https://api.freshservice.com/#update_a_ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `description` | body | `string` | no |  |
| `requester_id` | body | `number` | no |  |
| `email` | body | `string` | no | The requester's email address; a new one is added as a contact. |
| `phone` | body | `string` | no | With a phone and no email, `name` is required. |
| `name` | body | `string` | no | The requester's name. |
| `subject` | body | `string` | no |  |
| `status` | body | `number` | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | `number` | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `responder_id` | body | `number` | no | The agent it is assigned to. |
| `group_id` | body | `number` | no |  |
| `department_id` | body | `number` | no |  |
| `tags` | body | `string[]` | no | An update replaces the ticket's tags: send every tag that should stay. |
| `custom_fields` | body | `unknown` | no | Custom field names and values. |

Returns `{ ticket: { id: number; subject?: string; status?: number; priority?: number; requester_id?: number; responder_id?: number; created_at?: string; updated_at?: string } }`.

### `api.conversations.list(…)`

`GET /tickets/{id}/conversations` · [docs](<https://api.freshservice.com/#list_all_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.conversations.create(…)`

`POST /tickets/{id}/reply` · [docs](<https://api.freshservice.com/#create_a_reply>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `body` | body | `string` | yes | The content, in HTML. |
| `from_email` | body | `string` | no | The support address it is sent from. |
| `cc_emails` | body | `string[]` | no |  |
| `bcc_emails` | body | `string[]` | no |  |

Returns `{ conversation: { id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string } }`.

### `api.notes.create(…)`

`POST /tickets/{ticket_id}/notes` · [docs](<https://api.freshservice.com/#create_a_note>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | `number` | yes |  |
| `body` | body | `string` | yes | The content, in HTML. |
| `private` | body | `boolean` | no | True by default; false makes a public note the requester sees. |
| `notify_emails` | body | `string[]` | no | Agents or users to notify about the note. |

Returns `{ conversation: { id: number; ticket_id?: number; user_id?: number; body?: unknown; private?: boolean; incoming?: boolean; created_at?: string; updated_at?: string } }`.

### `api.requesters.list(…)`

`GET /requesters` · [docs](<https://api.freshservice.com/#list_all_requesters>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `mobile_phone_number` | query | `string` | no |  |
| `work_phone_number` | query | `string` | no |  |
| `include_agents` | query | `boolean` | no | True lists agents too. |
| `per_page` | query | `integer` | no | 30 by default, at most 100. |

Yields `{ id: number; first_name?: string; last_name?: string; primary_email?: string; job_title?: string; active?: boolean; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.
