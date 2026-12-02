# eDesk

Generated from [`src/catalogue/edesk.ts`](../../src/catalogue/edesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `edesk`, imported from `0-integrations/catalogue/edesk`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.edesk.com/reference/whoami
- Base URL: `https://api.edesk.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | Create it at dashboard.edesk.com/api-token, with full access to Tickets and Messages and read access to Contacts and Channels. The API is the paid eDesk Connector add-on. |

```ts
import { edesk } from '0-integrations/catalogue/edesk';

// In integrations({ ... }):
entries: [edesk],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/edesk.
const api = await app.open(edesk, connectionId, owner);
const answer = await api?.tickets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://developers.edesk.com/reference/listtickets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | an integer | no | 20 by default, at most 1000. |
| `order_by` | query | a string, one of `id`, `created_at`, `last_updated_at` | no |  |
| `order_direction` | query | a string, one of `asc`, `desc` | no |  |
| `filter_status_equals` | query | a string, one of `Scheduled`, `Spam`, `Archived`, `Open`, `Pending`, `Closed`, `Locked`, `ToDo`, `Waiting`, `Resolved`, `Snoozed` | no |  |
| `filter_contact_id_equals` | query | an integer | no |  |
| `filter_channel_id_equals` | query | an integer | no |  |
| `fsf_query` | query | a string | no | Full-text search, as the eDesk app's search box. |

Returns an object with `data` (a list, each an object with `id` (an integer), `subject?` (a string), `status?` (a string), `channel_id?` (an integer), `contact_id?` (an integer), `uri?` (a string), `created_at?` (a string), `last_updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `tickets.get`

`GET /tickets/{ticketId}` · [docs](https://developers.edesk.com/reference/getticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `channel_id?` (an integer), `contact_id?` (an integer), `uri?` (a string), `created_at?` (a string), `last_updated_at?` (a string)), or null when it is not found.

### `tickets.create`

`POST /tickets` · [docs](https://developers.edesk.com/reference/createticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `contact_id` | body | an integer | no |  |
| `tag_ids` | body | a list, each an integer | no | Tag ids, as GET /tags lists them. |
| `channel_id` | body | an integer | yes | The channel to open it on, as GET /channels lists them. |
| `status` | body | a string, one of `Scheduled`, `Archived`, `Open`, `Pending`, `Closed` | yes |  |
| `sales_order_id` | body | an integer | no | Required when the channel is Kaufland, Fnac, Veepee or Mirakl. |
| `external_order_id` | body | a string | no | The marketplace order id, when you do not have the sales_order_id. |

Returns an object with `data` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `channel_id?` (an integer), `contact_id?` (an integer), `uri?` (a string), `created_at?` (a string), `last_updated_at?` (a string)).

### `tickets.update`

`PUT /tickets/{ticketId}` · [docs](https://developers.edesk.com/reference/updateticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | an integer | yes |  |
| `subject` | body | a string | no |  |
| `contact_id` | body | an integer | no |  |
| `tag_ids` | body | a list, each an integer | no | Tag ids, as GET /tags lists them. |
| `status` | body | a string, one of `Scheduled`, `Archived`, `Open`, `Pending`, `Closed` | no |  |
| `owner_user_id` | body | an integer | no | The user it is assigned to. |

Returns an object with `data` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `channel_id?` (an integer), `contact_id?` (an integer), `uri?` (a string), `created_at?` (a string), `last_updated_at?` (a string)).

### `messages.list`

`GET /tickets/{ticketId}/messages` · [docs](https://developers.edesk.com/reference/listticketmessages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticketId` | path | an integer | yes |  |
| `itemsPerPage` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a number), `ticket_id?` (a number), `type?` (a string), `direction?` (a string), `body?` (any JSON value), `from_consumer_id?` (an integer), `delivered?` (a boolean), `created_at?` (an integer)).

Paged (`page`): a walk reads the records at `data`.

### `messages.create`

`POST /messages` · [docs](https://developers.edesk.com/reference/createmessage)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | body | a number | yes |  |
| `body` | body | a string | yes |  |
| `type` | body | a string, one of `Message`, `Note` | yes | Message: a reply to the buyer; Note: an internal note, never sent. |
| `send` | body | a boolean | no | true queues a Message for delivery to the channel. |
| `subject` | body | a string | no |  |
| `status` | body | a string, one of `Open`, `Pending`, `Closed`, `Archived` | no | The ticket's status once it is added. |

Returns an object with `data` (an object with `id` (a number), `ticket_id?` (a number), `type?` (a string), `direction?` (a string), `body?` (any JSON value), `from_consumer_id?` (an integer), `delivered?` (a boolean), `created_at?` (an integer)).

### `contacts.list`

`GET /contacts` · [docs](https://developers.edesk.com/reference/contacts_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | an integer | no | 20 by default, at most 1000. |
| `email` | query | a string | no |  |
| `name` | query | a string | no |  |
| `fsf_query` | query | a string | no | Searches the contacts' name and email. |
| `filter_channel_id_equals` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (an integer), `channel_id?` (an integer), `full_name?` (a string), `email?` (a string), `phone_number?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `channels.list`

`GET /channels` · [docs](https://developers.edesk.com/reference/listchannels)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemsPerPage` | query | an integer | no | 20 (the default), 50, 100, 500 or 1000. |

Returns an object with `data` (a list, each an object with `id` (an integer), `type?` (a string), `name?` (a string), `brand?` (a string), `country?` (a string), `currency?` (a string)).

Paged (`page`): a walk reads the records at `data`.
