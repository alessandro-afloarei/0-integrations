# Customerly

Generated from [`src/catalogue/customerly.ts`](../../src/catalogue/customerly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_me_me_getme>
- Import: `import { customerly } from '0-integrations/catalogue/customerly'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.customerly.io/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | Your project's access token, under Project Settings, Installation, Public API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_list_listall>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`opened`, `snoozed`, `closed`, `spam`) | no |  |
| `account_id` | query | `integer` | no |  |
| `team_id` | query | `integer` | no |  |
| `keyword` | query | `string` | no |  |
| `search_type` | query | `string` (`contacts`, `messages`) | no |  |
| `order` | query | `string` (`newest_first`, `oldest_first`) | no |  |
| `per_page` | query | `integer` | no | 15 by default. |

Yields `{ conversation_id: integer; is_open?: boolean; tag?: string; origin_channel?: string; conversation_url?: string; created_at?: integer; last_activity_at?: integer; contact?: { contact_id?: integer; name?: string; email?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_list_getone>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `integer` | yes |

Returns `{ conversation_id: integer; is_open?: boolean; tag?: string; origin_channel?: string; conversation_url?: string; created_at?: integer; last_activity_at?: integer; contact?: { contact_id?: integer; name?: string; email?: string } }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://customerly.readme.io/reference/post_officialcustomerly_apipublic_v2_conversations_conversations_create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `polymorphic_contact_id` | body | `string` | yes | A contact id, or cuid:, clid:, wa:, uem: or lem: and the value. |
| `sender_type` | body | `"account"` | yes | The account (team member) account\_id sends the message: this entry takes the account's form only. |
| `account_id` | body | `integer` | yes |  |
| `content` | body | `string` | no | HTML. |
| `attachments` | body | `{ filename: string; base64: string }[]` | no |  |
| `channel` | body | `string` (`in_app`, `email`) | no | in\_app by default. |
| `assignee_type` | body | `string` (`account`, `team`) | no | Given with assignee\_id. |
| `assignee_id` | body | `integer` | no |  |

Require at least one set: `content`; or `attachments`.

Returns `{ conversation_id: integer; is_open?: boolean; tag?: string; origin_channel?: string; conversation_url?: string; created_at?: integer; last_activity_at?: integer; contact?: { contact_id?: integer; name?: string; email?: string } }`.

### `api.conversations.update(…)`

`PATCH /conversations/{conversation_id}/status` · [docs](<https://customerly.readme.io/reference/patch_officialcustomerly_apipublic_v2_conversations_conversations_updatestatus>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `status` | body | `string` (`opened`, `snoozed`, `closed`) | yes |  |
| `snooze_time` | body | `integer` | no | Seconds; required only when status is snoozed. |

Returns `{ conversation_id: integer; is_open?: boolean; tag?: string; origin_channel?: string; conversation_url?: string; created_at?: integer; last_activity_at?: integer; contact?: { contact_id?: integer; name?: string; email?: string } }`.

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_messages_listall>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `order` | query | `string` (`newest_first`, `oldest_first`) | no |  |
| `per_page` | query | `integer` | no | 15 by default, at most 100. |

Yields `{ id: integer; conversation_id?: integer; type?: string; channel?: string; content?: unknown; sent_date?: integer; account?: { account_id?: integer; name?: string }; contact?: { contact_id?: integer; name?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://customerly.readme.io/reference/post_officialcustomerly_apipublic_v2_conversations_messages_create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `sender_type` | body | `"account"` | yes | The account (team member) account\_id sends the message: this entry takes the account's form only. |
| `account_id` | body | `integer` | yes |  |
| `content` | body | `string` | no | HTML. |
| `attachments` | body | `{ filename: string; base64: string }[]` | no |  |
| `is_note` | body | `boolean` | no | true keeps the message an internal note, seen only by team members. |

Require at least one set: `content`; or `attachments`.

Returns `{ id: integer; conversation_id?: integer; type?: string; channel?: string; content?: unknown; sent_date?: integer; account?: { account_id?: integer; name?: string }; contact?: { contact_id?: integer; name?: string } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_contacts_contacts_listcontacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default, at most 100. |
| `keyword` | query | `string` | no | At least 3 characters. |
| `role` | query | `string` (`lead`, `user`) | no |  |
| `sort_by` | query | `string` (`name`, `email`) | no |  |
| `order` | query | `string` (`ascending`, `descending`) | no |  |

Yields `{ contact_id: integer; name?: string; role?: string; email?: string; custom_contact_id?: string; whatsapp_number?: string }`.

Paged (`cursor`), read with `for await`.
