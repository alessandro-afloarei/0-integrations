# Freshdesk

Generated from [`src/catalogue/freshdesk.ts`](../../src/catalogue/freshdesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `freshdesk`, imported from `0-integrations/catalogue/freshdesk`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.freshdesk.com/api/#authentication
- Base URL: `https://{domain}.freshdesk.com/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Freshdesk domain | the person |  |  | The part before .freshdesk.com in your helpdesk's address; a custom domain (CNAME) does not reach the API. |
| `apiKey` | API key | the person, secret |  |  | Your API key, under Profile settings, below the change password section. What it can do follows your agent role. |

```ts
import { freshdesk } from '0-integrations/catalogue/freshdesk';

// In integrations({ ... }):
entries: [freshdesk],

// The person's form posts { secret: { apiKey }, values: { domain } } to https://app.example.com/api/integrations/connect/freshdesk.
const api = await app.open(freshdesk, connectionId, owner);
const answer = await api?.tickets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://developers.freshdesk.com/api/#list_all_tickets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `new_and_my_open`, `watching`, `spam`, `deleted` | no |  |
| `requester_id` | query | a number | no |  |
| `email` | query | a string | no |  |
| `company_id` | query | a number | no |  |
| `updated_since` | query | a string | no | An ISO 8601 time. Without it, only tickets created in the past 30 days are listed; a list stops at 300 pages. |
| `order_by` | query | a string, one of `created_at`, `due_by`, `updated_at`, `status` | no |  |
| `order_type` | query | a string, one of `asc`, `desc` | no |  |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns a list, each an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `tickets.search`

`GET /search/tickets` · [docs](https://developers.freshdesk.com/api/#filter_tickets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes | Ticket fields in double quotes, up to 512 characters: "priority:3 AND status:2". |

Returns an object with `total?` (a number), `results` (a list, each an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `tickets.get`

`GET /tickets/{id}` · [docs](https://developers.freshdesk.com/api/#view_a_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |

Returns an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `tickets.create`

`POST /tickets` · [docs](https://developers.freshdesk.com/api/#create_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requester_id` | body | a number | no |  |
| `email` | body | a string | no | The requester's email address; a new one is added as a contact. |
| `facebook_id` | body | a string | no |  |
| `phone` | body | a string | no | With a phone and no email, `name` is required. |
| `twitter_id` | body | a string | no |  |
| `unique_external_id` | body | a string | no |  |
| `name` | body | a string | no | The requester's name. |
| `subject` | body | a string | no |  |
| `description` | body | a string | no | The ticket's HTML content. |
| `status` | body | a number | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | a number | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `type` | body | a string | no |  |
| `responder_id` | body | a number | no | The agent it is assigned to. |
| `group_id` | body | a number | no |  |
| `tags` | body | a list, each a string | no |  |
| `custom_fields` | body | any JSON value | no | Custom field names and values. |

Give every argument of at least one set: `requester_id`; or `email`; or `facebook_id`; or `phone`; or `twitter_id`; or `unique_external_id`.

Returns an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

### `tickets.update`

`PUT /tickets/{id}` · [docs](https://developers.freshdesk.com/api/#update_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `requester_id` | body | a number | no |  |
| `email` | body | a string | no | The requester's email address; a new one is added as a contact. |
| `facebook_id` | body | a string | no |  |
| `phone` | body | a string | no | With a phone and no email, `name` is required. |
| `twitter_id` | body | a string | no |  |
| `unique_external_id` | body | a string | no |  |
| `name` | body | a string | no | The requester's name. |
| `subject` | body | a string | no |  |
| `description` | body | a string | no | The ticket's HTML content. |
| `status` | body | a number | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | a number | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `type` | body | a string | no |  |
| `responder_id` | body | a number | no | The agent it is assigned to. |
| `group_id` | body | a number | no |  |
| `tags` | body | a list, each a string | no |  |
| `custom_fields` | body | any JSON value | no | Custom field names and values. |

Returns an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

### `conversations.list`

`GET /tickets/{id}/conversations` · [docs](https://developers.freshdesk.com/api/#list_all_ticket_notes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns a list, each an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `conversations.create`

`POST /tickets/{id}/reply` · [docs](https://developers.freshdesk.com/api/#reply_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `body` | body | a string | no | The content, in HTML. |
| `structured_body` | body | any JSON value | no | For a web chat or mobile SDK ticket, in place of `body`: { body_contents: [...] }. |
| `from_email` | body | a string | no | The support address it is sent from. |
| `cc_emails` | body | a list, each a string | no |  |
| `bcc_emails` | body | a list, each a string | no |  |

Give every argument of at least one set: `body`; or `structured_body`.

Returns an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

### `notes.create`

`POST /tickets/{ticket_id}/notes` · [docs](https://developers.freshdesk.com/api/#add_note_to_a_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | a number | yes |  |
| `body` | body | a string | no | The content, in HTML. |
| `structured_body` | body | any JSON value | no | For a web chat or mobile SDK ticket, in place of `body`: { body_contents: [...] }. |
| `private` | body | a boolean | no | True by default; false makes a public note the requester sees. |
| `notify_emails` | body | a list, each a string | no | Agents or users to notify about the note. |

Give every argument of at least one set: `body`; or `structured_body`.

Returns an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

### `contacts.list`

`GET /contacts` · [docs](https://developers.freshdesk.com/api/#list_all_contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `mobile` | query | a string | no |  |
| `phone` | query | a string | no |  |
| `company_id` | query | a number | no |  |
| `state` | query | a string, one of `blocked`, `deleted`, `unverified`, `verified` | no |  |
| `updated_since` | query | a string | no |  |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns a list, each an object with `id` (a number), `name?` (a string), `email?` (a string), `phone?` (a string), `mobile?` (a string), `company_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `contacts.search`

`GET /contacts/autocomplete` · [docs](https://developers.freshdesk.com/api/#search_contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | a string | yes | The start of a word of the contact's name. |

Returns a list, each an object with `id` (a number), `name?` (a string).
