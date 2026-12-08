# Front

Generated from [`src/catalogue/front.ts`](../../src/catalogue/front.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://dev.frontapp.com/docs/oauth>
- Id: `front`, imported from `0-integrations/catalogue/front`
- Categories: support, mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.frontapp.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.front` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://app.frontapp.com/oauth/authorize`; the code is exchanged at `https://app.frontapp.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Only a Front admin can authorize it.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/front`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://app.frontapp.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.frontapp.com/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(front, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own Front instance: an app for every Front customer connects with the OAuth 2 sign-in, as Front requires. An admin makes the token under Settings, Developers, API Tokens, with Access resources and the read, write and send permissions on the inboxes the app uses. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://dev.frontapp.com/reference/list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 100. |
| `page_token` | query | a string | no | The page\_token of the last answer's \_pagination.next link. |

Returns an object with `_pagination?` (an object with `next?` (a string)), `_results` (a list, each an object with `id` (a string), `type` (a string), `subject` (a string), `status` (a string), `status_category?` (a string), `is_closed` (a boolean), `created_at?` (a number), `updated_at?` (a number)).

### `api.conversations.search(…)`

`GET /conversations/search/{query}` · [docs](<https://dev.frontapp.com/reference/search-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | path | a string | yes |  |
| `limit` | query | an integer | no | 50 by default, at most 100. |
| `page_token` | query | a string | no | The page\_token of the last answer's \_pagination.next link. |

Returns an object with `_pagination?` (an object with `next?` (a string)), `_total?` (an integer), `_results` (a list, each an object with `id` (a string), `type` (a string), `subject` (a string), `status` (a string), `status_category?` (a string), `is_closed` (a boolean), `created_at?` (a number), `updated_at?` (a number)).

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://dev.frontapp.com/reference/get-conversation-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type` (a string), `subject` (a string), `status` (a string), `status_category?` (a string), `is_closed` (a boolean), `created_at?` (a number), `updated_at?` (a number), or `null` when it is not found.

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://dev.frontapp.com/reference/list-inboxes>)

Returns an object with `_results` (a list, each an object with `id` (a string), `name?` (a string), `is_private?` (a boolean), `is_public?` (a boolean)).

### `api.drafts.create(…)`

`POST /channels/{channel_id}/drafts` · [docs](<https://dev.frontapp.com/reference/create-draft>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | path | a string | yes |  |
| `to` | body | a list, each a string | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | yes |  |
| `author_id` | body | a string | no |  |
| `mode` | body | a string, one of `private`, `shared` | no |  |

Returns an object with `id` (a string), `type?` (a string), `subject?` (a string), `blurb?` (a string), `draft_mode?` (a string), `created_at?` (a number).

### `api.messages.create(…)`

`POST /channels/{channel_id}/messages` · [docs](<https://dev.frontapp.com/reference/create-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | path | a string | yes |  |
| `to` | body | a list, each a string | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | yes |  |
| `author_id` | body | a string | no |  |
| `sender_name` | body | a string | no |  |
| `text` | body | a string | no |  |

Give every argument of at least one set: `to`; or `cc`; or `bcc`.

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.conversations.update(…)`

`PATCH /conversations/{conversation_id}` · [docs](<https://dev.frontapp.com/reference/update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `assignee_id` | body | a string, or null | no | A teammate's id; null unassigns. |
| `inbox_id` | body | a string | no | Moves the conversation to this inbox. |
| `status` | body | a string, one of `archived`, `open` | no | Give status or status\_id, not both. |
| `status_id` | body | a string | no | A ticket status id (ticketing must be on); give status or status\_id. |
| `tag_ids` | body | a list, each a string | no | Every tag of the conversation: replaces its tags. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://dev.frontapp.com/reference/list-conversation-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `limit` | query | an integer | no | 50 by default, at most 100. |
| `page_token` | query | a string | no | The page\_token of the last answer's \_pagination.next link. |

Returns an object with `_pagination?` (an object with `next?` (a string)), `_results` (a list, each an object with `id` (a string), `type?` (a string), `is_inbound?` (a boolean), `created_at?` (a number), `subject?` (a string), `blurb?` (a string), `body?` (any JSON value)).

### `api.replies.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://dev.frontapp.com/reference/create-message-reply>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `to` | body | a list, each a string | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | yes |  |
| `channel_id` | body | a string | no | The channel to send from. |
| `text` | body | a string | no |  |
| `options` | body | an object with `tag_ids?` (a list, each a string), `archive?` (a boolean) | no | archive is true by default: the conversation is archived as the reply is sent. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.comments.create(…)`

`POST /conversations/{conversation_id}/comments` · [docs](<https://dev.frontapp.com/reference/add-comment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `body` | body | a string | yes |  |
| `is_pinned` | body | a boolean | no |  |

Returns an object with `id` (a string), `body` (any JSON value), `posted_at?` (a number), `is_pinned` (a boolean).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://dev.frontapp.com/reference/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 100. |
| `page_token` | query | a string | no | The page\_token of the last answer's \_pagination.next link. |

Returns an object with `_pagination?` (an object with `next?` (a string)), `_results` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `is_private?` (a boolean), `handles?` (a list, each an object with `handle` (a string), `source` (a string))).

## Webhook

HMAC-SHA256 of `{timestamp}:{body}`, base64, in the `x-front-signature` header.
The timestamp, in the `x-front-request-timestamp` header, is checked for age.
Each delivery is deduped on the body's `payload.id`; a delivery without it is not deduped.
A handshake when the body's `type` is `sync` is answered with the `x-front-challenge` header as text.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/front`.
