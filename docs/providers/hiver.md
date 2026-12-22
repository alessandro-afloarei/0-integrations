# Hiver

Generated from [`src/catalogue/hiver.ts`](../../src/catalogue/hiver.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.hiverhq.com/hiver-api>
- Import: `import { hiver } from '0-integrations/catalogue/hiver'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.hiverhq.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | API access is on Hiver's Pro plan and up. Only a Hiver admin can make a key: Admin Panel \> Integrations \> Developer APIs \> Create an API key, then switch the app on. It has an admin user's access. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://developer.hiverhq.com/hiver-api/inbox/list-all-the-inboxes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results per page, 10 to 100; 10 by default. |

Yields `{ id: string; display_name?: string; email?: string; channel_type?: string; inbox_type?: string; created_at?: number; updated_at?: number }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.list(…)`

`GET /inboxes/{inbox_id}/conversations` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/get-conversations-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | Results per page, 10 to 100; 10 by default. |

Yields `{ id: unknown; status?: string; assignee?: { assignee_type?: string; assignee_id?: number }; tag_ids?: unknown; gmail_thread_id?: string; private_permalink?: string; public_permalink?: string }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /inboxes/{inbox_id}/conversations/{conversation_id}` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/get-a-conversation-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | `string` | yes |  |
| `conversation_id` | path | `string` | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | `string` | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |

Returns `{ data: { id: unknown; status?: string; assignee?: { assignee_type?: string; assignee_id?: number }; tag_ids?: unknown; gmail_thread_id?: string; private_permalink?: string; public_permalink?: string }[] }`.

### `api.conversations.update(…)`

`PATCH /inboxes/{inbox_id}/conversations/{conversation_id}` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/update-conversation-in-the-inbox>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | `string` | yes |  |
| `conversation_id` | path | `string` | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | `string` | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |
| `status` | body | `{ name?: string }` | no | name: open, close or pending. |
| `assignee` | body | `{ email?: string }` | no |  |
| `tags` | body | `{ to_apply?: unknown; to_remove?: unknown }` | no | The tags to apply and to remove. |

Returns provider response as-is (or `null` when empty).

### `api.notes.create(…)`

`POST /inboxes/{inbox_id}/conversations/{conversation_id}/notes` · `multipart/form-data` · [docs](<https://developer.hiverhq.com/hiver-api/conversations/create-note-on-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | `string` | yes |  |
| `conversation_id` | path | `string` | yes | A Hiver conversation id or a Gmail thread id. |
| `user_email` | query | `string` | no | Required only when conversation\_id is a Gmail thread id from that inbox user's own mailbox. |
| `content` | form | `string` | yes | The note: plain text, emoji and a safe subset of HTML. |
| `parent_note_id` | form | `string` | no | A note of the same conversation this one replies to. |
| `notify_all` | form | `boolean` | no | Notifies every inbox member and surfaces @all in the note. |

Returns `{ data: { id: string; conversation_id?: string; content?: string; parent_note_id?: string } }`.
