# Customerly

Generated from [`src/catalogue/customerly.ts`](../../src/catalogue/customerly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `customerly`, imported from `0-integrations/catalogue/customerly`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_me_me_getme
- Base URL: `https://api.customerly.io/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | Your project's access token, under Project Settings, Installation, Public API. |

```ts
import { customerly } from '0-integrations/catalogue/customerly';

// In integrations({ ... }):
entries: [customerly],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/customerly.
const api = await app.open(customerly, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_list_listall)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `opened`, `snoozed`, `closed`, `spam` | no |  |
| `account_id` | query | an integer | no |  |
| `team_id` | query | an integer | no |  |
| `keyword` | query | a string | no |  |
| `search_type` | query | a string, one of `contacts`, `messages` | no |  |
| `order` | query | a string, one of `newest_first`, `oldest_first` | no |  |
| `per_page` | query | an integer | no | 15 by default. |

Returns an object with `conversations` (a list, each an object with `conversation_id` (an integer), `is_open?` (a boolean), `tag?` (a string), `origin_channel?` (a string), `conversation_url?` (a string), `created_at?` (an integer), `last_activity_at?` (an integer), `contact?` (an object with `contact_id?` (an integer), `name?` (a string), `email?` (a string))).

Paged (`cursor`): a walk reads the records at `conversations`.

### `conversations.get`

`GET /conversations/{conversation_id}` · [docs](https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_list_getone)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |

Returns an object with `conversation_id` (an integer), `is_open?` (a boolean), `tag?` (a string), `origin_channel?` (a string), `conversation_url?` (a string), `created_at?` (an integer), `last_activity_at?` (an integer), `contact?` (an object with `contact_id?` (an integer), `name?` (a string), `email?` (a string)), or null when it is not found.

### `conversations.create`

`POST /conversations` · [docs](https://customerly.readme.io/reference/post_officialcustomerly_apipublic_v2_conversations_conversations_create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `polymorphic_contact_id` | body | a string | yes | A contact id, or cuid:, clid:, wa:, uem: or lem: and the value. |
| `sender_type` | body | `account` | yes | The account (team member) account_id sends the message: this entry takes the account's form only. |
| `account_id` | body | an integer | yes |  |
| `content` | body | a string | no | HTML. |
| `attachments` | body | a list, each an object with `filename` (a string), `base64` (a string) | no |  |
| `channel` | body | a string, one of `in_app`, `email` | no | in_app by default. |
| `assignee_type` | body | a string, one of `account`, `team` | no | Given with assignee_id. |
| `assignee_id` | body | an integer | no |  |

Give every argument of at least one set: `content`; or `attachments`.

Returns an object with `conversation_id` (an integer), `is_open?` (a boolean), `tag?` (a string), `origin_channel?` (a string), `conversation_url?` (a string), `created_at?` (an integer), `last_activity_at?` (an integer), `contact?` (an object with `contact_id?` (an integer), `name?` (a string), `email?` (a string)).

### `conversations.update`

`PATCH /conversations/{conversation_id}/status` · [docs](https://customerly.readme.io/reference/patch_officialcustomerly_apipublic_v2_conversations_conversations_updatestatus)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `status` | body | a string, one of `opened`, `snoozed`, `closed` | yes |  |
| `snooze_time` | body | an integer | no | Seconds; required only when status is snoozed. |

Returns an object with `conversation_id` (an integer), `is_open?` (a boolean), `tag?` (a string), `origin_channel?` (a string), `conversation_url?` (a string), `created_at?` (an integer), `last_activity_at?` (an integer), `contact?` (an object with `contact_id?` (an integer), `name?` (a string), `email?` (a string)).

### `messages.list`

`GET /conversations/{conversation_id}/messages` · [docs](https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_conversations_messages_listall)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `order` | query | a string, one of `newest_first`, `oldest_first` | no |  |
| `per_page` | query | an integer | no | 15 by default, at most 100. |

Returns an object with `messages` (a list, each an object with `id` (an integer), `conversation_id?` (an integer), `type?` (a string), `channel?` (a string), `content?` (any JSON value), `sent_date?` (an integer), `account?` (an object with `account_id?` (an integer), `name?` (a string)), `contact?` (an object with `contact_id?` (an integer), `name?` (a string))).

Paged (`cursor`): a walk reads the records at `messages`.

### `messages.create`

`POST /conversations/{conversation_id}/messages` · [docs](https://customerly.readme.io/reference/post_officialcustomerly_apipublic_v2_conversations_messages_create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `sender_type` | body | `account` | yes | The account (team member) account_id sends the message: this entry takes the account's form only. |
| `account_id` | body | an integer | yes |  |
| `content` | body | a string | no | HTML. |
| `attachments` | body | a list, each an object with `filename` (a string), `base64` (a string) | no |  |
| `is_note` | body | a boolean | no | true keeps the message an internal note, seen only by team members. |

Give every argument of at least one set: `content`; or `attachments`.

Returns an object with `id` (an integer), `conversation_id?` (an integer), `type?` (a string), `channel?` (a string), `content?` (any JSON value), `sent_date?` (an integer), `account?` (an object with `account_id?` (an integer), `name?` (a string)), `contact?` (an object with `contact_id?` (an integer), `name?` (a string)).

### `contacts.list`

`GET /contacts` · [docs](https://customerly.readme.io/reference/get_officialcustomerly_apipublic_v2_contacts_contacts_listcontacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 100. |
| `keyword` | query | a string | no | At least 3 characters. |
| `role` | query | a string, one of `lead`, `user` | no |  |
| `sort_by` | query | a string, one of `name`, `email` | no |  |
| `order` | query | a string, one of `ascending`, `descending` | no |  |

Returns an object with `contacts` (a list, each an object with `contact_id` (an integer), `name?` (a string), `role?` (a string), `email?` (a string), `custom_contact_id?` (a string), `whatsapp_number?` (a string)).

Paged (`cursor`): a walk reads the records at `contacts`.
