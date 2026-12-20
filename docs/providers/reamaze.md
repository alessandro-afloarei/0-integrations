# Re:amaze

Generated from [`src/catalogue/reamaze.ts`](../../src/catalogue/reamaze.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.reamaze.com/api>
- Import: `import { reamaze } from '0-integrations/catalogue/reamaze'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{brand}.reamaze.io/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiToken}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `brand` | Brand | the user | The brand's host name before .reamaze.io (acme for acme.reamaze.io), on the Brand Settings page. |
| `email` | Login email | the user | The email you sign in to Re:amaze with. |
| `apiToken` | API token | the user, secret | Your own token: Settings, Developer, API Token, Generate New Token. Every user has one, and the API acts as that user. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://www.reamaze.com/api/get_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` (`archived`, `open`, `unassigned`, `all`) | no | Unarchived conversations by default. |
| `for` | query | `string` | no | A user's email: only the conversations relevant to that user. |
| `sort` | query | `string` (`updated`, `changed`) | no | By creation time by default. |
| `tag` | query | `string` | no | Tags, comma separated. |
| `category` | query | `string` | no | A channel's slug. |
| `start_date` | query | `string` | no | ISO 8601; filters by the latest customer message. |
| `end_date` | query | `string` | no | ISO 8601; filters by the latest customer message. |
| `page` | query | `integer` | no | The page; the answer gives page\_size and page\_count. |

Returns `{ page_count?: integer; total_count?: integer; conversations: { slug: string; subject?: string; status?: integer; created_at?: string; tag_list?: string[]; category?: { slug?: string; name?: string }; author?: { name?: string; email?: string }; assignee?: unknown }[] }`.

### `api.conversations.get(…)`

`GET /conversations/{slug}` · [docs](<https://www.reamaze.com/api/get_conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `slug` | path | `string` | yes |

Returns `{ slug: string; subject?: string; status?: integer; created_at?: string; tag_list?: string[]; category?: { slug?: string; name?: string }; author?: { name?: string; email?: string }; assignee?: unknown }`.

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://www.reamaze.com/api/post_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation` | body | `{ subject?: string; category?: string; status?: integer; tag_list?: string[]; assignee?: string; user?: { name?: string; email?: string }; message?: { body?: string; recipients?: string[]; suppress_notifications?: boolean } }` | yes | A conversation made on behalf of a customer (user): category should be set to the slug of the channel to create it in; assignee a staff email; status a number: 0 Open, 1 Responded, 2 Done, 4 Archived, 5 On Hold, 6 Auto-Done, 7 AI Agent Assigned or 8 AI Agent Done (the entry does not check the value); message.suppress\_notifications true sends no email or integration notification. |

Returns `{ slug: string; subject?: string; status?: integer; created_at?: string; tag_list?: string[]; category?: { slug?: string; name?: string }; author?: { name?: string; email?: string }; assignee?: unknown }`.

### `api.conversations.update(…)`

`PUT /conversations/{slug}` · [docs](<https://www.reamaze.com/api/put_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | `string` | yes |  |
| `conversation` | body | `{ status?: integer; tag_list?: string[]; assignee?: { email?: string }; category?: string }` | yes | Each key optional. status: 0 Open, 1 Responded, 2 Done, 4 Archived, 5 On Hold, 6 Auto-Done, 7 AI Agent Assigned or 8 AI Agent Done (the entry does not check the value). assignee.email: a staff user's email. category: an email channel's slug to move it to. |

Returns `{ slug: string; subject?: string; status?: integer; created_at?: string; tag_list?: string[]; category?: { slug?: string; name?: string }; author?: { name?: string; email?: string }; assignee?: unknown }`.

### `api.messages.list(…)`

`GET /conversations/{slug}/messages` · [docs](<https://www.reamaze.com/api/get_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | `string` | yes |  |
| `filter` | query | `string` (`staff`, `customer`) | no |  |
| `page` | query | `integer` | no | The page; the answer gives page\_size and page\_count. |

Returns `{ page_count?: integer; total_count?: integer; messages: { body?: unknown; visibility?: integer; origin?: integer; origin_id?: string; created_at?: string; user?: { name?: string; email?: string } }[] }`.

### `api.messages.create(…)`

`POST /conversations/{slug}/messages` · [docs](<https://www.reamaze.com/api/post_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | `string` | yes |  |
| `message` | body | `{ body?: string; visibility?: integer; suppress_notifications?: boolean; recipients?: string[]; origin_id?: string }` | yes | body may be markdown; visibility 0 (Regular, the customer gets it) or 1 (Internal Note); suppress\_notifications true sends no email or integration notification; recipients are email addresses or phone numbers; origin\_id helps prevent duplicates. |

Returns `{ body?: unknown; visibility?: integer; origin?: integer; origin_id?: string; created_at?: string; user?: { name?: string; email?: string } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://www.reamaze.com/api/get_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | no | Searches contacts by name or email. |
| `type` | query | `string` (`email`, `mobile`) | no |  |
| `sort` | query | `"date"` | no | By name by default; date orders newest first. |
| `page` | query | `integer` | no | The page; the answer gives page\_size and page\_count. |

Returns `{ page_count?: integer; total_count?: integer; contacts: { name?: string; email?: string; friendly_name?: string }[] }`.
