# eDesk

Generated from [`src/catalogue/edesk.ts`](../../src/catalogue/edesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.edesk.com/reference/whoami>
- Import: `import { edesk } from '0-integrations/catalogue/edesk'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.edesk.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | Create it at dashboard.edesk.com/api-token, with full access to Tickets and Messages and read access to Contacts and Channels. The API is the paid eDesk Connector add-on. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developers.edesk.com/reference/listtickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | `integer` | no | 20 by default, at most 1000. |
| `order_by` | query | `string` (`id`, `created_at`, `last_updated_at`) | no |  |
| `order_direction` | query | `string` (`asc`, `desc`) | no |  |
| `filter_status_equals` | query | `string` (`Scheduled`, `Spam`, `Archived`, `Open`, `Pending`, `Closed`, `Locked`, `ToDo`, `Waiting`, `Resolved`, `Snoozed`) | no |  |
| `filter_contact_id_equals` | query | `integer` | no |  |
| `filter_channel_id_equals` | query | `integer` | no |  |
| `fsf_query` | query | `string` | no | Full-text search, as the eDesk app's search box. |

Yields `{ id: integer; subject?: string; status?: string; channel_id?: integer; contact_id?: integer; uri?: string; created_at?: string; last_updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticketId}` · [docs](<https://developers.edesk.com/reference/getticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticketId` | path | `integer` | yes |

Returns `{ data: { id: integer; subject?: string; status?: string; channel_id?: integer; contact_id?: integer; uri?: string; created_at?: string; last_updated_at?: string } }` (or `null` on 404).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developers.edesk.com/reference/createticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes |  |
| `contact_id` | body | `integer` | no |  |
| `tag_ids` | body | `integer[]` | no | Tag ids, as GET /tags lists them. |
| `channel_id` | body | `integer` | yes | The channel to open it on, as GET /channels lists them. |
| `status` | body | `string` (`Scheduled`, `Archived`, `Open`, `Pending`, `Closed`) | yes |  |
| `sales_order_id` | body | `integer` | no | Required when the channel is Kaufland, Fnac, Veepee or Mirakl. |
| `external_order_id` | body | `string` | no | The marketplace order id, when you do not have the sales\_order\_id. |

Returns `{ data: { id: integer; subject?: string; status?: string; channel_id?: integer; contact_id?: integer; uri?: string; created_at?: string; last_updated_at?: string } }`.

### `api.tickets.update(…)`

`PUT /tickets/{ticketId}` · [docs](<https://developers.edesk.com/reference/updateticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | `integer` | yes |  |
| `subject` | body | `string` | no |  |
| `contact_id` | body | `integer` | no |  |
| `tag_ids` | body | `integer[]` | no | Tag ids, as GET /tags lists them. |
| `status` | body | `string` (`Scheduled`, `Archived`, `Open`, `Pending`, `Closed`) | no |  |
| `owner_user_id` | body | `integer` | no | The user it is assigned to. |

Returns `{ data: { id: integer; subject?: string; status?: string; channel_id?: integer; contact_id?: integer; uri?: string; created_at?: string; last_updated_at?: string } }`.

### `api.messages.list(…)`

`GET /tickets/{ticketId}/messages` · [docs](<https://developers.edesk.com/reference/listticketmessages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | `integer` | yes |  |
| `itemsPerPage` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: number; ticket_id?: number; type?: string; direction?: string; body?: unknown; from_consumer_id?: integer; delivered?: boolean; created_at?: integer }`.

Paged (`page`), read with `for await`.

### `api.messages.create(…)`

`POST /messages` · [docs](<https://developers.edesk.com/reference/createmessage>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | body | `number` | yes |  |
| `body` | body | `string` | yes |  |
| `type` | body | `string` (`Message`, `Note`) | yes | Message: a reply to the buyer; Note: an internal note, never sent. |
| `send` | body | `boolean` | no | true queues a Message for delivery to the channel. |
| `subject` | body | `string` | no |  |
| `status` | body | `string` (`Open`, `Pending`, `Closed`, `Archived`) | no | The ticket's status once it is added. |

Returns `{ data: { id: number; ticket_id?: number; type?: string; direction?: string; body?: unknown; from_consumer_id?: integer; delivered?: boolean; created_at?: integer } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.edesk.com/reference/contacts_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | `integer` | no | 20 by default, at most 1000. |
| `email` | query | `string` | no |  |
| `name` | query | `string` | no |  |
| `fsf_query` | query | `string` | no | Searches the contacts' name and email. |
| `filter_channel_id_equals` | query | `integer` | no |  |

Yields `{ id: integer; channel_id?: integer; full_name?: string; email?: string; phone_number?: string }`.

Paged (`cursor`), read with `for await`.

### `api.channels.list(…)`

`GET /channels` · [docs](<https://developers.edesk.com/reference/listchannels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | `integer` | no | 20 (the default), 50, 100, 500 or 1000. |

Yields `{ id: integer; type?: string; name?: string; brand?: string; country?: string; currency?: string }`.

Paged (`page`), read with `for await`.
