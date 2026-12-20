# Front

Generated from [`src/catalogue/front.ts`](../../src/catalogue/front.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.frontapp.com/docs/oauth>
- Import: `import { front } from '0-integrations/catalogue/front'`
- Categories: support, mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.frontapp.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.front` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://app.frontapp.com/oauth/authorize`; the code is exchanged at `https://app.frontapp.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Only a Front admin can authorize it.”

- Redirect URI: `<baseUrl>/callback/front`.
- Scopes: none.
- Refresh: `https://app.frontapp.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.frontapp.com/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(front, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own Front instance: an app for every Front customer connects with the OAuth 2 sign-in, as Front requires. An admin makes the token under Settings, Developers, API Tokens, with Access resources and the read, write and send permissions on the inboxes the app uses. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://dev.frontapp.com/reference/list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 100. |
| `page_token` | query | `string` | no | The page\_token of the last answer's \_pagination.next link. |

Returns `{ _pagination?: { next?: string }; _results: { id: string; type: string; subject: string; status: string; status_category?: string; is_closed: boolean; created_at?: number; updated_at?: number }[] }`.

### `api.conversations.search(…)`

`GET /conversations/search/{query}` · [docs](<https://dev.frontapp.com/reference/search-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | path | `string` | yes |  |
| `limit` | query | `integer` | no | 50 by default, at most 100. |
| `page_token` | query | `string` | no | The page\_token of the last answer's \_pagination.next link. |

Returns `{ _pagination?: { next?: string }; _total?: integer; _results: { id: string; type: string; subject: string; status: string; status_category?: string; is_closed: boolean; created_at?: number; updated_at?: number }[] }`.

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://dev.frontapp.com/reference/get-conversation-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `string` | yes |

Returns `{ id: string; type: string; subject: string; status: string; status_category?: string; is_closed: boolean; created_at?: number; updated_at?: number }` (or `null` on 404).

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://dev.frontapp.com/reference/list-inboxes>)

Returns `{ _results: { id: string; name?: string; is_private?: boolean; is_public?: boolean }[] }`.

### `api.drafts.create(…)`

`POST /channels/{channel_id}/drafts` · [docs](<https://dev.frontapp.com/reference/create-draft>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `channel_id` | path | `string` | yes |
| `to` | body | `string[]` | no |
| `cc` | body | `string[]` | no |
| `bcc` | body | `string[]` | no |
| `subject` | body | `string` | no |
| `body` | body | `string` | yes |
| `author_id` | body | `string` | no |
| `mode` | body | `string` (`private`, `shared`) | no |

Returns `{ id: string; type?: string; subject?: string; blurb?: string; draft_mode?: string; created_at?: number }`.

### `api.messages.create(…)`

`POST /channels/{channel_id}/messages` · [docs](<https://dev.frontapp.com/reference/create-message>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `channel_id` | path | `string` | yes |
| `to` | body | `string[]` | no |
| `cc` | body | `string[]` | no |
| `bcc` | body | `string[]` | no |
| `subject` | body | `string` | no |
| `body` | body | `string` | yes |
| `author_id` | body | `string` | no |
| `sender_name` | body | `string` | no |
| `text` | body | `string` | no |

Require at least one set: `to`; or `cc`; or `bcc`.

Returns provider response as-is (or `null` when empty).

### `api.conversations.update(…)`

`PATCH /conversations/{conversation_id}` · [docs](<https://dev.frontapp.com/reference/update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `assignee_id` | body | `string` or `null` | no | A teammate's id; null unassigns. |
| `inbox_id` | body | `string` | no | Moves the conversation to this inbox. |
| `status` | body | `string` (`archived`, `open`) | no | Give status or status\_id, not both. |
| `status_id` | body | `string` | no | A ticket status id (ticketing must be on); give status or status\_id. |
| `tag_ids` | body | `string[]` | no | Every tag of the conversation: replaces its tags. |

Returns provider response as-is (or `null` when empty).

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://dev.frontapp.com/reference/list-conversation-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | 50 by default, at most 100. |
| `page_token` | query | `string` | no | The page\_token of the last answer's \_pagination.next link. |

Returns `{ _pagination?: { next?: string }; _results: { id: string; type?: string; is_inbound?: boolean; created_at?: number; subject?: string; blurb?: string; body?: unknown }[] }`.

### `api.replies.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://dev.frontapp.com/reference/create-message-reply>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `to` | body | `string[]` | no |  |
| `cc` | body | `string[]` | no |  |
| `bcc` | body | `string[]` | no |  |
| `subject` | body | `string` | no |  |
| `body` | body | `string` | yes |  |
| `channel_id` | body | `string` | no | The channel to send from. |
| `text` | body | `string` | no |  |
| `options` | body | `{ tag_ids?: string[]; archive?: boolean }` | no | archive is true by default: the conversation is archived as the reply is sent. |

Returns provider response as-is (or `null` when empty).

### `api.comments.create(…)`

`POST /conversations/{conversation_id}/comments` · [docs](<https://dev.frontapp.com/reference/add-comment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `string` | yes |
| `body` | body | `string` | yes |
| `is_pinned` | body | `boolean` | no |

Returns `{ id: string; body: unknown; posted_at?: number; is_pinned: boolean }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://dev.frontapp.com/reference/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 100. |
| `page_token` | query | `string` | no | The page\_token of the last answer's \_pagination.next link. |

Returns `{ _pagination?: { next?: string }; _results: { id: string; name?: string; description?: string; is_private?: boolean; handles?: { handle: string; source: string }[] }[] }`.

## Webhook

HMAC-SHA256 of `{timestamp}:{body}` (base64) in `x-front-signature`.
Timestamp in `x-front-request-timestamp` (checked for age).
Deduped on body `payload.id`; deliveries without it are not deduped.
Handshake when the body's `type` is `sync` echoes header `x-front-challenge` as text.

Webhook endpoint: `<baseUrl>/webhooks/front`.
