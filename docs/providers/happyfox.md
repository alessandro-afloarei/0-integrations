# HappyFox

Generated from [`src/catalogue/happyfox.ts`](../../src/catalogue/happyfox.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>
- Id: `happyfox`, imported from `0-integrations/catalogue/happyfox`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/1.1/json`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `{token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | HappyFox host | the person |  |  | Your HappyFox account's host, such as acme.happyfox.com, or acme.happyfox.net for an account hosted in the EU. |
| `apiKey` | API key | the person |  |  | Made under Apps, Goodies, API, with its auth code; an account signed up recently may need HappyFox support to open the API settings. |
| `authCode` | Auth code | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tickets.list(…)`

`GET /tickets/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | 10 by default, at most 50; `page_info.page_count` counts pages of this size. |
| `status` | query | a string | no | \_all (the default), or a status ID. |
| `category` | query | an integer | no |  |
| `q` | query | a string | no | A search, such as contact:"james@example.com" or status:"New". |
| `sort` | query | a string | no |  |

Yields each record: an object with `id` (an integer), `display_id?` (a string), `subject?` (a string), `status?` (an object with `id?` (an integer), `name?` (a string)), `priority?` (an object with `id?` (an integer), `name?` (a string)), `user?` (an object with `id?` (an integer), `email?` (a string)), `created_at?` (a string), `last_updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /ticket/{ticket_number}/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | a string | yes | The ticket number, or its ID such as HFS00000001. |

Returns an object with `id` (an integer), `display_id?` (a string), `subject?` (a string), `status?` (an object with `id?` (an integer), `name?` (a string)), `priority?` (an object with `id?` (an integer), `name?` (a string)), `user?` (an object with `id?` (an integer), `email?` (a string)), `created_at?` (a string), `last_updated_at?` (a string).

### `api.tickets.create(…)`

`POST /tickets/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `category` | body | an integer | yes | The ID of a public category. |
| `text` | body | a string | no |  |
| `html` | body | a string | no |  |
| `name` | body | a string | no | The contact's name; required for a new contact. |
| `email` | body | a string | no | The contact's email address; required for a new contact. |
| `phone` | body | a string | no |  |
| `priority` | body | an integer | no |  |
| `assignee` | body | an integer, or null | no |  |
| `tags` | body | a string | no |  |
| `cc` | body | a string | no |  |
| `bcc` | body | a string | no |  |
| `due_date` | body | a string | no |  |
| `visible_only_staff` | body | a boolean | no | True makes the ticket private. |

Give every argument of at least one set: `text`; or `html`.

Returns an object with `id` (an integer), `display_id?` (a string), `subject?` (a string), `status?` (an object with `id?` (an integer), `name?` (a string)), `priority?` (an object with `id?` (an integer), `name?` (a string)), `user?` (an object with `id?` (an integer), `email?` (a string)), `created_at?` (a string), `last_updated_at?` (a string).

### `api.tickets.update(…)`

`POST /ticket/{ticket_number}/staff_update/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | a string | yes | The ticket number, or its ID such as HFS00000001. |
| `staff` | body | an integer | yes | The ID of the agent adding it (from /staff/). |
| `status` | body | an integer | no | A status ID (from /statuses/). |
| `priority` | body | an integer | no | A priority ID (from /priorities/). |
| `assignee` | body | an integer, or null | no | An agent ID; null leaves the ticket unassigned. |
| `due_date` | body | a string | no | yyyy-mm-dd or dd/mm/yyyy. |
| `tags` | body | a string | no | Tags separated by commas. |
| `time_spent` | body | an integer | no | Minutes; required when the category asks for it. |
| `html` | body | a string | no |  |
| `plaintext` | body | a string | no |  |
| `update_customer` | body | a boolean | no | True sends the reply to the ticket's contact; false by default. |
| `subject` | body | a string | no | The reply's subject. |
| `cc` | body | a string | no |  |
| `bcc` | body | a string | no |  |

Returns an object with `id` (an integer), `display_id?` (a string), `subject?` (a string), `status?` (an object with `id?` (an integer), `name?` (a string)), `priority?` (an object with `id?` (an integer), `name?` (a string)), `user?` (an object with `id?` (an integer), `email?` (a string)), `created_at?` (a string), `last_updated_at?` (a string).

### `api.notes.create(…)`

`POST /ticket/{ticket_number}/staff_pvtnote/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | a string | yes | The ticket number, or its ID such as HFS00000001. |
| `staff` | body | an integer | yes | The ID of the agent adding it (from /staff/). |
| `status` | body | an integer | no | A status ID (from /statuses/). |
| `priority` | body | an integer | no | A priority ID (from /priorities/). |
| `assignee` | body | an integer, or null | no | An agent ID; null leaves the ticket unassigned. |
| `due_date` | body | a string | no | yyyy-mm-dd or dd/mm/yyyy. |
| `tags` | body | a string | no | Tags separated by commas. |
| `time_spent` | body | an integer | no | Minutes; required when the category asks for it. |
| `html` | body | a string | no |  |
| `plaintext` | body | a string | no |  |
| `alert` | body | a string | no | s alerts all subscribers, c the category's agents, or an agent ID. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.users.list(…)`

`GET /users/` · [docs](<https://support.happyfox.com/kb/article/1092-contacts-and-contact-groups-api-endpoints/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | 10 by default, at most 50; `page_info.page_count` counts pages of this size. |
| `q` | query | a string | no | A search, such as email:adam@example.com. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `tickets_count?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.
