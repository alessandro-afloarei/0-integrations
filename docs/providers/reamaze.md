# Re:amaze

Generated from [`src/catalogue/reamaze.ts`](../../src/catalogue/reamaze.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.reamaze.com/api>
- Id: `reamaze`, imported from `0-integrations/catalogue/reamaze`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{brand}.reamaze.io/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiToken}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `brand` | Brand | the person |  |  | The brand's host name before .reamaze.io (acme for acme.reamaze.io), on the Brand Settings page. |
| `email` | Login email | the person |  |  | The email you sign in to Re:amaze with. |
| `apiToken` | API token | the person, secret |  |  | Your own token: Settings, Developer, API Token, Generate New Token. Every user has one, and the API acts as that user. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://www.reamaze.com/api/get_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string, one of `archived`, `open`, `unassigned`, `all` | no | Unarchived conversations by default. |
| `for` | query | a string | no | A user's email: only the conversations relevant to that user. |
| `sort` | query | a string, one of `updated`, `changed` | no | By creation time by default. |
| `tag` | query | a string | no | Tags, comma separated. |
| `category` | query | a string | no | A channel's slug. |
| `start_date` | query | a string | no | ISO 8601; filters by the latest customer message. |
| `end_date` | query | a string | no | ISO 8601; filters by the latest customer message. |
| `page` | query | an integer | no | The page; the answer gives page\_size and page\_count. |

Returns an object with `page_count?` (an integer), `total_count?` (an integer), `conversations` (a list, each an object with `slug` (a string), `subject?` (a string), `status?` (an integer), `created_at?` (a string), `tag_list?` (a list, each a string), `category?` (an object with `slug?` (a string), `name?` (a string)), `author?` (an object with `name?` (a string), `email?` (a string)), `assignee?` (any JSON value)).

### `api.conversations.get(…)`

`GET /conversations/{slug}` · [docs](<https://www.reamaze.com/api/get_conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | a string | yes |  |

Returns an object with `slug` (a string), `subject?` (a string), `status?` (an integer), `created_at?` (a string), `tag_list?` (a list, each a string), `category?` (an object with `slug?` (a string), `name?` (a string)), `author?` (an object with `name?` (a string), `email?` (a string)), `assignee?` (any JSON value).

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://www.reamaze.com/api/post_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation` | body | an object with `subject?` (a string), `category?` (a string), `status?` (an integer), `tag_list?` (a list, each a string), `assignee?` (a string), `user?` (an object with `name?` (a string), `email?` (a string)), `message?` (an object with `body?` (a string), `recipients?` (a list, each a string), `suppress_notifications?` (a boolean)) | yes | A conversation made on behalf of a customer (user): category should be set to the slug of the channel to create it in; assignee a staff email; status a number: 0 Open, 1 Responded, 2 Done, 4 Archived, 5 On Hold, 6 Auto-Done, 7 AI Agent Assigned or 8 AI Agent Done (the entry does not check the value); message.suppress\_notifications true sends no email or integration notification. |

Returns an object with `slug` (a string), `subject?` (a string), `status?` (an integer), `created_at?` (a string), `tag_list?` (a list, each a string), `category?` (an object with `slug?` (a string), `name?` (a string)), `author?` (an object with `name?` (a string), `email?` (a string)), `assignee?` (any JSON value).

### `api.conversations.update(…)`

`PUT /conversations/{slug}` · [docs](<https://www.reamaze.com/api/put_conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | a string | yes |  |
| `conversation` | body | an object with `status?` (an integer), `tag_list?` (a list, each a string), `assignee?` (an object with `email?` (a string)), `category?` (a string) | yes | Each key optional. status: 0 Open, 1 Responded, 2 Done, 4 Archived, 5 On Hold, 6 Auto-Done, 7 AI Agent Assigned or 8 AI Agent Done (the entry does not check the value). assignee.email: a staff user's email. category: an email channel's slug to move it to. |

Returns an object with `slug` (a string), `subject?` (a string), `status?` (an integer), `created_at?` (a string), `tag_list?` (a list, each a string), `category?` (an object with `slug?` (a string), `name?` (a string)), `author?` (an object with `name?` (a string), `email?` (a string)), `assignee?` (any JSON value).

### `api.messages.list(…)`

`GET /conversations/{slug}/messages` · [docs](<https://www.reamaze.com/api/get_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | a string | yes |  |
| `filter` | query | a string, one of `staff`, `customer` | no |  |
| `page` | query | an integer | no | The page; the answer gives page\_size and page\_count. |

Returns an object with `page_count?` (an integer), `total_count?` (an integer), `messages` (a list, each an object with `body?` (any JSON value), `visibility?` (an integer), `origin?` (an integer), `origin_id?` (a string), `created_at?` (a string), `user?` (an object with `name?` (a string), `email?` (a string))).

### `api.messages.create(…)`

`POST /conversations/{slug}/messages` · [docs](<https://www.reamaze.com/api/post_messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `slug` | path | a string | yes |  |
| `message` | body | an object with `body?` (a string), `visibility?` (an integer), `suppress_notifications?` (a boolean), `recipients?` (a list, each a string), `origin_id?` (a string) | yes | body may be markdown; visibility 0 (Regular, the customer gets it) or 1 (Internal Note); suppress\_notifications true sends no email or integration notification; recipients are email addresses or phone numbers; origin\_id helps prevent duplicates. |

Returns an object with `body?` (any JSON value), `visibility?` (an integer), `origin?` (an integer), `origin_id?` (a string), `created_at?` (a string), `user?` (an object with `name?` (a string), `email?` (a string)).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://www.reamaze.com/api/get_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | Searches contacts by name or email. |
| `type` | query | a string, one of `email`, `mobile` | no |  |
| `sort` | query | `date` | no | By name by default; date orders newest first. |
| `page` | query | an integer | no | The page; the answer gives page\_size and page\_count. |

Returns an object with `page_count?` (an integer), `total_count?` (an integer), `contacts` (a list, each an object with `name?` (a string), `email?` (a string), `friendly_name?` (a string)).
