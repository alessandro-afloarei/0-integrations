# HappyFox

Generated from [`src/catalogue/happyfox.ts`](../../src/catalogue/happyfox.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>
- Import: `import { happyfox } from '0-integrations/catalogue/happyfox'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/1.1/json`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `{token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | HappyFox host | the user | Your HappyFox account's host, such as acme.happyfox.com, or acme.happyfox.net for an account hosted in the EU. |
| `apiKey` | API key | the user | Made under Apps, Goodies, API, with its auth code; an account signed up recently may need HappyFox support to open the API settings. |
| `authCode` | Auth code | the user, secret |  |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | 10 by default, at most 50; `page_info.page_count` counts pages of this size. |
| `status` | query | `string` | no | \_all (the default), or a status ID. |
| `category` | query | `integer` | no |  |
| `q` | query | `string` | no | A search, such as contact:"james@example.com" or status:"New". |
| `sort` | query | `string` | no |  |

Yields `{ id: integer; display_id?: string; subject?: string; status?: { id?: integer; name?: string }; priority?: { id?: integer; name?: string }; user?: { id?: integer; email?: string }; created_at?: string; last_updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /ticket/{ticket_number}/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | `string` | yes | The ticket number, or its ID such as HFS00000001. |

Returns `{ id: integer; display_id?: string; subject?: string; status?: { id?: integer; name?: string }; priority?: { id?: integer; name?: string }; user?: { id?: integer; email?: string }; created_at?: string; last_updated_at?: string }`.

### `api.tickets.create(…)`

`POST /tickets/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes |  |
| `category` | body | `integer` | yes | The ID of a public category. |
| `text` | body | `string` | no |  |
| `html` | body | `string` | no |  |
| `name` | body | `string` | no | The contact's name; required for a new contact. |
| `email` | body | `string` | no | The contact's email address; required for a new contact. |
| `phone` | body | `string` | no |  |
| `priority` | body | `integer` | no |  |
| `assignee` | body | `integer` or `null` | no |  |
| `tags` | body | `string` | no |  |
| `cc` | body | `string` | no |  |
| `bcc` | body | `string` | no |  |
| `due_date` | body | `string` | no |  |
| `visible_only_staff` | body | `boolean` | no | True makes the ticket private. |

Require at least one set: `text`; or `html`.

Returns `{ id: integer; display_id?: string; subject?: string; status?: { id?: integer; name?: string }; priority?: { id?: integer; name?: string }; user?: { id?: integer; email?: string }; created_at?: string; last_updated_at?: string }`.

### `api.tickets.update(…)`

`POST /ticket/{ticket_number}/staff_update/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | `string` | yes | The ticket number, or its ID such as HFS00000001. |
| `staff` | body | `integer` | yes | The ID of the agent adding it (from /staff/). |
| `status` | body | `integer` | no | A status ID (from /statuses/). |
| `priority` | body | `integer` | no | A priority ID (from /priorities/). |
| `assignee` | body | `integer` or `null` | no | An agent ID; null leaves the ticket unassigned. |
| `due_date` | body | `string` | no | yyyy-mm-dd or dd/mm/yyyy. |
| `tags` | body | `string` | no | Tags separated by commas. |
| `time_spent` | body | `integer` | no | Minutes; required when the category asks for it. |
| `html` | body | `string` | no |  |
| `plaintext` | body | `string` | no |  |
| `update_customer` | body | `boolean` | no | True sends the reply to the ticket's contact; false by default. |
| `subject` | body | `string` | no | The reply's subject. |
| `cc` | body | `string` | no |  |
| `bcc` | body | `string` | no |  |

Returns `{ id: integer; display_id?: string; subject?: string; status?: { id?: integer; name?: string }; priority?: { id?: integer; name?: string }; user?: { id?: integer; email?: string }; created_at?: string; last_updated_at?: string }`.

### `api.notes.create(…)`

`POST /ticket/{ticket_number}/staff_pvtnote/` · [docs](<https://support.happyfox.com/kb/article/1039-happyfox-api-documentation/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | `string` | yes | The ticket number, or its ID such as HFS00000001. |
| `staff` | body | `integer` | yes | The ID of the agent adding it (from /staff/). |
| `status` | body | `integer` | no | A status ID (from /statuses/). |
| `priority` | body | `integer` | no | A priority ID (from /priorities/). |
| `assignee` | body | `integer` or `null` | no | An agent ID; null leaves the ticket unassigned. |
| `due_date` | body | `string` | no | yyyy-mm-dd or dd/mm/yyyy. |
| `tags` | body | `string` | no | Tags separated by commas. |
| `time_spent` | body | `integer` | no | Minutes; required when the category asks for it. |
| `html` | body | `string` | no |  |
| `plaintext` | body | `string` | no |  |
| `alert` | body | `string` | no | s alerts all subscribers, c the category's agents, or an agent ID. |

Returns provider response as-is (or `null` when empty).

### `api.users.list(…)`

`GET /users/` · [docs](<https://support.happyfox.com/kb/article/1092-contacts-and-contact-groups-api-endpoints/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | 10 by default, at most 50; `page_info.page_count` counts pages of this size. |
| `q` | query | `string` | no | A search, such as email:adam@example.com. |

Yields `{ id: integer; name?: string; email?: string; tickets_count?: integer; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.
