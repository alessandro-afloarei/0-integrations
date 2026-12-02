# Hiver

Generated from [`src/catalogue/hiver.ts`](../../src/catalogue/hiver.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.hiverhq.com/hiver-api>
- Id: `hiver`, imported from `0-integrations/catalogue/hiver`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.hiverhq.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | API access is on Hiver's Pro plan and up. Only a Hiver admin can make a key: Admin Panel \> Integrations \> Developer APIs \> Create an API key, then switch the app on. It has an admin user's access. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://developer.hiverhq.com/hiver-api/inbox/list-all-the-inboxes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, 10 to 100; 10 by default. |

Yields each record: an object with `id` (a string), `display_name?` (a string), `email?` (a string), `channel_type?` (a string), `inbox_type?` (a string), `created_at?` (a number), `updated_at?` (a number).

Paged (`cursor`), read with `for await`.

### `api.conversations.list(…)`

`GET /inboxes/{inbox_id}/conversations` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/get-conversations-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Results per page, 10 to 100; 10 by default. |

Yields each record: an object with `id` (any JSON value), `status?` (a string), `assignee?` (an object with `assignee_type?` (a string), `assignee_id?` (a number)), `tag_ids?` (any JSON value), `gmail_thread_id?` (a string), `private_permalink?` (a string), `public_permalink?` (a string).

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /inboxes/{inbox_id}/conversations/{conversation_id}` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/get-a-conversation-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `conversation_id` | path | a string | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | a string | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |

Returns an object with `data` (a list, each an object with `id` (any JSON value), `status?` (a string), `assignee?` (an object with `assignee_type?` (a string), `assignee_id?` (a number)), `tag_ids?` (any JSON value), `gmail_thread_id?` (a string), `private_permalink?` (a string), `public_permalink?` (a string)).

### `api.conversations.update(…)`

`PATCH /inboxes/{inbox_id}/conversations/{conversation_id}` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/update-conversation-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `conversation_id` | path | a string | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | a string | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |
| `status` | body | an object with `name?` (a string) | no | name: open, close or pending. |
| `assignee` | body | an object with `email?` (a string) | no |  |
| `tags` | body | an object with `to_apply?` (any JSON value), `to_remove?` (any JSON value) | no | The tags to apply and to remove. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.notes.create(…)`

`POST /inboxes/{inbox_id}/conversations/{conversation_id}/notes` · sent as `multipart/form-data` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/create-note-on-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `conversation_id` | path | a string | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | a string | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |
| `content` | form | a string | yes | The note: plain text, emoji and a safe subset of HTML. |
| `parent_note_id` | form | a string | no | A note of the same conversation this one replies to. |
| `notify_all` | form | a boolean | no | Notifies every inbox member and surfaces @all in the note. |

Returns an object with `data` (an object with `id` (a string), `conversation_id?` (a string), `content?` (a string), `parent_note_id?` (a string)).
