# Freshservice

Generated from [`src/catalogue/freshservice.ts`](../../src/catalogue/freshservice.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `freshservice`, imported from `0-integrations/catalogue/freshservice`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.freshservice.com/#authentication
- Base URL: `https://{domain}.freshservice.com/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Freshservice domain | the person |  |  | The part before .freshservice.com in your service desk's address; a custom domain (CNAME) does not reach the API. |
| `apiKey` | API key | the person, secret |  |  | Your API key, under Profile settings, below the change password section. What it can do follows your agent role. |

```ts
import { freshservice } from '0-integrations/catalogue/freshservice';

// In integrations({ ... }):
entries: [freshservice],

// The person's form posts { secret: { apiKey }, values: { domain } } to https://app.example.com/api/integrations/connect/freshservice.
const api = await app.open(freshservice, connectionId, owner);
const answer = await api?.tickets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://api.freshservice.com/#view_all_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `new_and_my_open`, `watching`, `spam`, `deleted` | no |  |
| `requester_id` | query | a number | no |  |
| `email` | query | a string | no |  |
| `updated_since` | query | a string | no | An ISO 8601 time. Without it, only tickets created in the past 30 days are listed. |
| `type` | query | a string | no | Incident or Service Request. |
| `workspace_id` | query | a number | no | Without it, the primary workspace; 0 lists every workspace. |
| `order_type` | query | a string, one of `asc`, `desc` | no |  |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns an object with `tickets` (a list, each an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `tickets`.

### `tickets.search`

`GET /tickets/filter` · [docs](https://api.freshservice.com/#filter_tickets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes | Ticket fields in double quotes, up to 512 characters: "priority:3 AND status:2". |

Returns an object with `total?` (a number), `tickets` (a list, each an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `tickets`.

### `tickets.get`

`GET /tickets/{id}` · [docs](https://api.freshservice.com/#view_a_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |

Returns an object with `ticket` (an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `tickets.create`

`POST /tickets` · [docs](https://api.freshservice.com/#create_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `description` | body | a string | yes | The ticket's HTML content. |
| `requester_id` | body | a number | no |  |
| `email` | body | a string | no | The requester's email address; a new one is added as a contact. |
| `phone` | body | a string | no | With a phone and no email, `name` is required. |
| `name` | body | a string | no | The requester's name. |
| `subject` | body | a string | no |  |
| `status` | body | a number | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | a number | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `responder_id` | body | a number | no | The agent it is assigned to. |
| `group_id` | body | a number | no |  |
| `department_id` | body | a number | no |  |
| `tags` | body | a list, each a string | no | An update replaces the ticket's tags: send every tag that should stay. |
| `custom_fields` | body | any JSON value | no | Custom field names and values. |

Give every argument of at least one set: `requester_id`; or `email`; or `phone`.

Returns an object with `ticket` (an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

### `tickets.update`

`PUT /tickets/{id}` · [docs](https://api.freshservice.com/#update_a_ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `description` | body | a string | no |  |
| `requester_id` | body | a number | no |  |
| `email` | body | a string | no | The requester's email address; a new one is added as a contact. |
| `phone` | body | a string | no | With a phone and no email, `name` is required. |
| `name` | body | a string | no | The requester's name. |
| `subject` | body | a string | no |  |
| `status` | body | a number | no | 2 open, 3 pending, 4 resolved, 5 closed. |
| `priority` | body | a number | no | 1 low, 2 medium, 3 high, 4 urgent. |
| `responder_id` | body | a number | no | The agent it is assigned to. |
| `group_id` | body | a number | no |  |
| `department_id` | body | a number | no |  |
| `tags` | body | a list, each a string | no | An update replaces the ticket's tags: send every tag that should stay. |
| `custom_fields` | body | any JSON value | no | Custom field names and values. |

Returns an object with `ticket` (an object with `id` (a number), `subject?` (a string), `status?` (a number), `priority?` (a number), `requester_id?` (a number), `responder_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

### `conversations.list`

`GET /tickets/{id}/conversations` · [docs](https://api.freshservice.com/#list_all_conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns an object with `conversations` (a list, each an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `conversations`.

### `conversations.create`

`POST /tickets/{id}/reply` · [docs](https://api.freshservice.com/#create_a_reply)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `body` | body | a string | yes | The content, in HTML. |
| `from_email` | body | a string | no | The support address it is sent from. |
| `cc_emails` | body | a list, each a string | no |  |
| `bcc_emails` | body | a list, each a string | no |  |

Returns an object with `conversation` (an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

### `notes.create`

`POST /tickets/{ticket_id}/notes` · [docs](https://api.freshservice.com/#create_a_note)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | a number | yes |  |
| `body` | body | a string | yes | The content, in HTML. |
| `private` | body | a boolean | no | True by default; false makes a public note the requester sees. |
| `notify_emails` | body | a list, each a string | no | Agents or users to notify about the note. |

Returns an object with `conversation` (an object with `id` (a number), `ticket_id?` (a number), `user_id?` (a number), `body?` (any JSON value), `private?` (a boolean), `incoming?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

### `requesters.list`

`GET /requesters` · [docs](https://api.freshservice.com/#list_all_requesters)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `mobile_phone_number` | query | a string | no |  |
| `work_phone_number` | query | a string | no |  |
| `include_agents` | query | a boolean | no | True lists agents too. |
| `per_page` | query | an integer | no | 30 by default, at most 100. |

Returns an object with `requesters` (a list, each an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `primary_email?` (a string), `job_title?` (a string), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`linkHeader`): a walk reads the records at `requesters`.
