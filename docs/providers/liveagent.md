# LiveAgent

Generated from [`src/catalogue/liveagent.ts`](../../src/catalogue/liveagent.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://support.liveagent.com/741982-API-key>
- Import: `import { liveagent } from '0-integrations/catalogue/liveagent'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{account}.ladesk.com/api/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `apikey` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `account` | LiveAgent account | the user | The part before .ladesk.com in your LiveAgent address. |
| `apiKey` | API key | the user, secret | An admin makes it under Configuration, System, API (v3). The API definition lists the privileges ticket.read, ticket.create and ticket.answer for tickets, and contact.read for contacts. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://support.ladesk.com/docs/api/v3/#/tickets/getTicketsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_sortDir` | query | `string` (`ASC`, `DESC`) | no |  |
| `_filters` | query | `string` | no | A JSON object {"column":"value"} or a JSON list \[\["column","operator","value"\]\]. |
| `_sortField` | query | `string` (`importance`, `date_created`, `date_changed`) | no |  |

Yields `{ id: string; subject?: string; status?: string; owner_contactid?: string; owner_email?: string; agentid?: string; date_created?: string; date_changed?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticketId}` · [docs](<https://support.ladesk.com/docs/api/v3/#/tickets/getTicket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticketId` | path | `string` | yes |

Returns `{ id: string; subject?: string; status?: string; owner_contactid?: string; owner_email?: string; agentid?: string; date_created?: string; date_changed?: string }` (or `null` on 404).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://support.ladesk.com/docs/api/v3/#/tickets/createTicket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `useridentifier` | body | `string` | yes |  |
| `subject` | body | `string` | yes |  |
| `departmentid` | body | `string` | yes |  |
| `recipient` | body | `string` | yes |  |
| `message` | body | `string` | yes |  |
| `recipient_name` | body | `string` | no |  |
| `carbon_copies` | body | `string` | no |  |
| `blind_carbon_copies` | body | `string` | no |  |
| `status` | body | `string` (`N`, `T`, `P`, `R`, `A`, `C`, `W`) | no | N by default: N new, T chatting, P calling, R resolved, A answered, C open, W postponed. |
| `do_not_send_mail` | body | `string` (`Y`, `N`) | no | Y sends no mail; N is the default. |
| `is_html_message` | body | `string` (`Y`, `N`) | no |  |
| `tags` | body | `string[]` | no | Tag IDs. |

Returns `{ id: string; subject?: string; status?: string; owner_contactid?: string; departmentid?: string; agentid?: string; code?: string; date_created?: string }`.

### `api.messages.list(…)`

`GET /tickets/{ticketId}/messages` · [docs](<https://support.ladesk.com/docs/api/v3/#/tickets/getTicketMessageGroups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | `string` | yes |  |
| `_sortDir` | query | `string` (`ASC`, `DESC`) | no |  |
| `_filters` | query | `string` | no | A JSON object {"column":"value"} or a JSON list \[\["column","operator","value"\]\]. |
| `includeQuotedMessages` | query | `boolean` | no |  |

Yields `{ id: string; parent_id?: string; userid?: string; user_full_name?: string; type?: string; status?: string; datecreated?: string; messages?: unknown }`.

Paged (`page`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://support.ladesk.com/docs/api/v3/#/contacts/getContactsList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_sortDir` | query | `string` (`ASC`, `DESC`) | no |  |
| `_filters` | query | `string` | no | A JSON object {"column":"value"} or a JSON list \[\["column","operator","value"\]\]. |

Yields `{ id: string; firstname?: string; lastname?: string; system_name?: string; emails?: unknown; company_id?: string; date_created?: string; date_changed?: string }`.

Paged (`page`), read with `for await`.
