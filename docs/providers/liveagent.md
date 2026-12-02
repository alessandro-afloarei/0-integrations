# LiveAgent

Generated from [`src/catalogue/liveagent.ts`](../../src/catalogue/liveagent.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `liveagent`, imported from `0-integrations/catalogue/liveagent`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://support.liveagent.com/741982-API-key
- Base URL: `https://{account}.ladesk.com/api/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `account` | LiveAgent account | the person |  |  | The part before .ladesk.com in your LiveAgent address. |
| `apiKey` | API key | the person, secret |  |  | An admin makes it under Configuration, System, API (v3). The API definition lists the privileges ticket.read, ticket.create and ticket.answer for tickets, and contact.read for contacts. |

```ts
import { liveagent } from '0-integrations/catalogue/liveagent';

// In integrations({ ... }):
entries: [liveagent],

// The person's form posts { secret: { apiKey }, values: { account } } to https://app.example.com/api/integrations/connect/liveagent.
const api = await app.open(liveagent, connectionId, owner);
const answer = await api?.tickets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://support.ladesk.com/docs/api/v3/#/tickets/getTicketsList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_sortDir` | query | a string, one of `ASC`, `DESC` | no |  |
| `_filters` | query | a string | no | A JSON object {"column":"value"} or a JSON list [["column","operator","value"]]. |
| `_sortField` | query | a string, one of `importance`, `date_created`, `date_changed` | no |  |

Returns a list, each an object with `id` (a string), `subject?` (a string), `status?` (a string), `owner_contactid?` (a string), `owner_email?` (a string), `agentid?` (a string), `date_created?` (a string), `date_changed?` (a string).

Paged (`page`): a walk reads each answer.

### `tickets.get`

`GET /tickets/{ticketId}` · [docs](https://support.ladesk.com/docs/api/v3/#/tickets/getTicket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | a string | yes |  |

Returns an object with `id` (a string), `subject?` (a string), `status?` (a string), `owner_contactid?` (a string), `owner_email?` (a string), `agentid?` (a string), `date_created?` (a string), `date_changed?` (a string), or null when it is not found.

### `tickets.create`

`POST /tickets` · [docs](https://support.ladesk.com/docs/api/v3/#/tickets/createTicket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `useridentifier` | body | a string | yes |  |
| `subject` | body | a string | yes |  |
| `departmentid` | body | a string | yes |  |
| `recipient` | body | a string | yes |  |
| `message` | body | a string | yes |  |
| `recipient_name` | body | a string | no |  |
| `carbon_copies` | body | a string | no |  |
| `blind_carbon_copies` | body | a string | no |  |
| `status` | body | a string, one of `N`, `T`, `P`, `R`, `A`, `C`, `W` | no | N by default: N new, T chatting, P calling, R resolved, A answered, C open, W postponed. |
| `do_not_send_mail` | body | a string, one of `Y`, `N` | no | Y sends no mail; N is the default. |
| `is_html_message` | body | a string, one of `Y`, `N` | no |  |
| `tags` | body | a list, each a string | no | Tag IDs. |

Returns an object with `id` (a string), `subject?` (a string), `status?` (a string), `owner_contactid?` (a string), `departmentid?` (a string), `agentid?` (a string), `code?` (a string), `date_created?` (a string).

### `messages.list`

`GET /tickets/{ticketId}/messages` · [docs](https://support.ladesk.com/docs/api/v3/#/tickets/getTicketMessageGroups)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | a string | yes |  |
| `_sortDir` | query | a string, one of `ASC`, `DESC` | no |  |
| `_filters` | query | a string | no | A JSON object {"column":"value"} or a JSON list [["column","operator","value"]]. |
| `includeQuotedMessages` | query | a boolean | no |  |

Returns a list, each an object with `id` (a string), `parent_id?` (a string), `userid?` (a string), `user_full_name?` (a string), `type?` (a string), `status?` (a string), `datecreated?` (a string), `messages?` (any JSON value).

Paged (`page`): a walk reads each answer.

### `contacts.list`

`GET /contacts` · [docs](https://support.ladesk.com/docs/api/v3/#/contacts/getContactsList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_sortDir` | query | a string, one of `ASC`, `DESC` | no |  |
| `_filters` | query | a string | no | A JSON object {"column":"value"} or a JSON list [["column","operator","value"]]. |

Returns a list, each an object with `id` (a string), `firstname?` (a string), `lastname?` (a string), `system_name?` (a string), `emails?` (any JSON value), `company_id?` (a string), `date_created?` (a string), `date_changed?` (a string).

Paged (`page`): a walk reads each answer.
