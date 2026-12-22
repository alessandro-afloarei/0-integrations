# Intercom

Generated from [`src/catalogue/intercom.ts`](../../src/catalogue/intercom.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.intercom.com/docs/references/rest-api/api.intercom.io/admins/identifyadmin>
- Import: `import { intercom } from '0-integrations/catalogue/intercom'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.intercom.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.intercom` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{appHost}/oauth`; the code is exchanged at `https://api.intercom.io/auth/eagle/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `appHost` | Region | the user | `app.intercom.com` | `app.intercom.com`, `app.eu.intercom.com`, `app.au.intercom.com` | Where the workspace is hosted: the US, the EU or Australia. A person who signs in with Google must pick their own region. |

- Redirect URI: `<baseUrl>/callback/intercom`.
- Scopes: none.
- Refresh: `https://api.intercom.io/auth/eagle/token`.
- Revoke: none declared.

### Key

Use `signInWith(intercom, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

This sign-in calls `https://{apiHost}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.intercom.io` | `api.intercom.io`, `api.eu.intercom.io`, `api.au.intercom.io` | Where the workspace is hosted: the US, the EU or Australia. |
| `accessToken` | Access token | the user, secret |  |  | For your own Intercom workspace: the Access Token in your app's Configure \> Authentication section in the Developer Hub, the app with the Read one admin, Read conversations, Write conversations and Read and list users and companies permissions. It reaches the conversations of the teammate who installed the app. Intercom requires OAuth for an app that reaches other people's workspaces. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/listconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default, at most 150. |

Yields `{ id: string; title?: string; state?: string; priority?: string; admin_assignee_id?: integer; created_at?: integer; updated_at?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.search(…)`

`POST /conversations/search` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/searchconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | yes | A filter (field, operator, value), or AND or OR over a list of filters. |
| `pagination` | body | `{ per_page?: integer }` | no | per\_page: 20 by default, at most 150. |

Yields `{ id: string; title?: string; state?: string; priority?: string; admin_assignee_id?: integer; created_at?: integer; updated_at?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/retrieveconversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversation_id` | path | `string` | yes |

Returns `{ id: string; title?: string; state?: string; priority?: string; admin_assignee_id?: integer; created_at?: integer; updated_at?: integer; conversation_parts?: { conversation_parts: { id: string; part_type?: string; body?: unknown; created_at?: integer }[] } }` (or `null` on 404).

### `api.conversations.update(…)`

`PUT /conversations/{conversation_id}` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/updateconversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `title` | body | `string` | no |  |
| `read` | body | `boolean` | no | Marks the conversation as read. |
| `company_id` | body | `string` or `null` | no | The company's Intercom id; null removes it. |

Returns `{ id: string; title?: string; state?: string; priority?: string; admin_assignee_id?: integer; created_at?: integer; updated_at?: integer }`.

### `api.replies.create(…)`

`POST /conversations/{conversation_id}/reply` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/replyconversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | `string` | yes |  |
| `message_type` | body | `string` (`comment`, `note`) | yes | comment reaches the customer; note keeps the reply internal, for teammates. |
| `type` | body | `"admin"` | yes | admin: a teammate replies. |
| `admin_id` | body | `string` | yes | The teammate who replies. |
| `body` | body | `string` | yes |  |
| `skip_notifications` | body | `boolean` | no | true sends no notifications. |

Returns `{ id: string; title?: string; state?: string; priority?: string; admin_assignee_id?: integer; created_at?: integer; updated_at?: integer }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/contacts/listcontacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 10 by default, at most 150. |

Yields `{ id: string; role?: string; email?: string; name?: string; external_id?: string; created_at?: integer; updated_at?: integer }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA1 of the raw body (hex) in `x-hub-signature` after `sha1=`.

Webhook endpoint: `<baseUrl>/webhooks/intercom`.
