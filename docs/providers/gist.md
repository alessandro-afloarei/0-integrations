# Gist

Generated from [`src/catalogue/gist.ts`](../../src/catalogue/gist.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.getgist.com/docs/working-with-oauth>
- Import: `import { gist } from '0-integrations/catalogue/gist'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getgist.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.gist` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.getgist.com/oauth/authorize`; the code is exchanged at `https://api.getgist.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Webhooks are on Gist's Premium plans: to receive them, in Settings, API, Webhooks, add an x-webhook-token request header holding a secret of your own, and give this app the same secret. The header shows only that the sender knows the secret: nothing signs the body.”

- Redirect URI: `<baseUrl>/callback/gist`.
- Scopes: `read_conversations`, `write_conversations`, `read_bulk_contacts`.
- Refresh: `https://api.getgist.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(gist, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Gist workspace, from Integration Settings: Gist asks an app for other workspaces to connect with OAuth 2. Webhooks are on Gist's Premium plans: in Settings, API, Webhooks, add an x-webhook-token request header holding a secret of your own, and give the app the same secret. The header shows only that the sender knows the secret: nothing signs the body. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developers.getgist.com/api/#list-all-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order` | query | `string` (`asc`, `desc`) | no | desc by default. |
| `status` | query | `string` (`all`, `open`, `closed`, `snoozed`) | no | all by default. |
| `order_by` | query | `string` (`created_at`, `updated_at`, `waiting_longest`) | no |  |
| `page` | query | `integer` | no | 1 by default. |

Returns provider response as-is (or `null` when empty).

### `api.conversations.search(…)`

`POST /conversations/search` · [docs](<https://developers.getgist.com/api/#search-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order` | query | `string` (`asc`, `desc`) | no | desc by default. |
| `status` | query | `string` (`all`, `open`, `closed`, `snoozed`) | no | all by default. |
| `order_by` | query | `string` (`created_at`, `updated_at`, `waiting_longest`) | no |  |
| `page` | query | `integer` | no | 1 by default. |
| `filter_query` | body | `{ criteria: { key: string; operator: string; value: unknown }[] }[]` | no | Criteria joined by AND, each a list of conditions joined by OR. |

Returns provider response as-is (or `null` when empty).

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://developers.getgist.com/api/#retrieve-a-conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `integer` | yes |

Returns `{ conversation: { id: integer; title?: string; channel?: string; state?: string; open?: boolean; created_at?: integer; updated_at?: integer; assignee?: unknown } }` (or `null` on 404).

### `api.conversations.update(…)`

`PATCH /conversations/{conversation_id}` · [docs](<https://developers.getgist.com/api/#update-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `title` | body | `string` | no |  |
| `custom_properties` | body | `unknown` | no |  |
| `state` | body | `string` (`open`, `closed`) | no | Closes or reopens the conversation; give teammate\_id, or type `bot`, with it. |
| `teammate_id` | body | `string` | no | The teammate who closes or reopens the conversation: with state, give this or type `bot`. |
| `type` | body | `"bot"` | no | A bot closes or reopens the conversation, not a teammate: with state, give this or teammate\_id. |

Returns `{ conversation: { id: integer; title?: string; channel?: string; state?: string; open?: boolean; created_at?: integer; updated_at?: integer; assignee?: unknown } }`.

### `api.messages.list(…)`

`GET /conversations/{conversation_id}/messages` · [docs](<https://developers.getgist.com/api/#retrieve-all-messages-within-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `page` | query | `integer` | no | 1 by default. |
| `per_page` | query | `integer` | no | 50 by default, at most 60. |
| `with_notes` | query | `boolean` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.messages.create(…)`

`POST /conversations/{conversation_id}/messages` · [docs](<https://developers.getgist.com/api/#reply-to-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `integer` | yes |  |
| `message_type` | body | `string` (`reply`, `note`) | yes | `note` keeps the message internal: notes are not visible to the contact. |
| `from` | body | `{ type: "teammate"; teammate_id: string }` | yes | teammate\_id is the teammate who writes: the agent the page requires the request to name. |
| `body` | body | `string` | yes |  |

Returns `{ message: { id: integer; conversation_id?: integer; message_type?: string; is_inbound?: boolean; channel?: string; created_at?: integer; body?: unknown; author?: { type?: string; id?: integer } } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.getgist.com/api/#list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 50 by default, at most 60. |
| `order` | query | `string` (`asc`, `desc`) | no |  |
| `order_by` | query | `string` (`last_seen_at`, `created_at`, `updated_at`, `signed_up_at`) | no |  |
| `email_like` | query | `string` | no |  |

Yields `{ id: unknown; type?: string; name?: string; email?: string; user_id?: unknown; created_at?: integer; updated_at?: integer; last_seen_at?: integer }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

Header `x-webhook-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/gist`.
