# Missive

Generated from [`src/catalogue/missive.ts`](../../src/catalogue/missive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://missiveapp.com/docs/developers/rest-api>
- Import: `import { missive } from '0-integrations/catalogue/missive'`
- Categories: mail, support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public.missiveapp.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | Create it in Missive's preferences, API tab, Create a new token; your organization needs the Productive plan. The token is yours and reaches every account you can open in Missive. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox` | query | `boolean` | no |  |
| `all` | query | `boolean` | no |  |
| `assigned` | query | `boolean` | no |  |
| `closed` | query | `boolean` | no |  |
| `snoozed` | query | `boolean` | no |  |
| `flagged` | query | `boolean` | no |  |
| `trashed` | query | `boolean` | no |  |
| `junked` | query | `boolean` | no |  |
| `drafts` | query | `boolean` | no |  |
| `shared_label` | query | `string` | no |  |
| `team_inbox` | query | `string` | no |  |
| `team_closed` | query | `string` | no |  |
| `team_all` | query | `string` | no |  |
| `limit` | query | `integer` | no | 25 by default, at most 50. |
| `until` | query | `integer` | no | The last\_activity\_at of the oldest conversation of the page before. |

Require at least one set: `inbox`; or `all`; or `assigned`; or `closed`; or `snoozed`; or `flagged`; or `trashed`; or `junked`; or `drafts`; or `shared_label`; or `team_inbox`; or `team_closed`; or `team_all`.

Returns `{ conversations: { id: string; subject?: string; latest_message_subject?: string; messages_count?: integer; created_at?: integer; last_activity_at?: integer; web_url?: string }[] }`.

### `api.conversations.get(…)`

`GET /conversations/{id}` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#get-a-conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ conversations: { id: string; subject?: string; latest_message_subject?: string; messages_count?: integer; created_at?: integer; last_activity_at?: integer; web_url?: string }[] }`.

### `api.sharedLabels.list(…)`

`GET /shared_labels` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-shared-labels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; name: string; name_with_parent_names: string; organization: string; color?: string; parent?: string }`.

Paged (`offset`), read with `for await`.

### `api.drafts.create(…)`

`POST /drafts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#create-a-draft>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | `{ subject?: string; body?: string; from_field?: { address: string; name?: string }; to_fields?: { address: string; name?: string }[]; cc_fields?: { address: string; name?: string }[]; bcc_fields?: { address: string; name?: string }[]; conversation?: string }` | yes | An email draft: from\_field must be one of your aliases; conversation appends it to that conversation. |

Returns provider response as-is (or `null` when empty).

### `api.messages.create(…)`

`POST /drafts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#send-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | `{ send: true; subject?: string; body?: string; from_field?: { address: string }; to_fields?: { address: string; name?: string }[]; cc_fields?: { address: string; name?: string }[]; bcc_fields?: { address: string; name?: string }[]; conversation?: string }` | yes | An email sent at once: from\_field must be one of your aliases; conversation sends it as a reply in that conversation. |

Returns provider response as-is (or `null` when empty).

### `api.conversations.update(…)`

`PATCH /conversations/{id}` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#update-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `conversations` | body | `{ id: string; subject?: string; close?: boolean; reopen?: boolean; add_to_inbox?: boolean; organization?: string; add_assignees?: string[]; remove_assignees?: string[]; add_shared_labels?: string[]; remove_shared_labels?: string[]; team?: string; add_to_team_inbox?: boolean }[]` | yes | One object, its id the path's; no post is created (system events can still appear; label change rules still run). organization is required with add\_assignees, remove\_assignees or add\_shared\_labels; team with add\_to\_team\_inbox. |

Returns `{ conversations: { id: string; subject?: string; latest_message_subject?: string; messages_count?: integer; created_at?: integer; last_activity_at?: integer; web_url?: string }[] }`.

### `api.messages.list(…)`

`GET /conversations/{id}/messages` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversation-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | 10 by default, at most 10. |
| `until` | query | `integer` | no | The delivered\_at of the oldest message of the page before. |

Returns `{ messages: { id: string; type?: string; subject?: string; preview?: string; from_field?: { name?: string; address?: string }; delivered_at?: integer; created_at?: integer; updated_at?: integer }[] }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_book` | query | `string` | yes | A contact book id. |
| `search` | query | `string` | no | Matched against every contact info: name, email, phone, organization. |
| `modified_since` | query | `integer` | no | A Unix time: contacts modified or created since. |
| `limit` | query | `integer` | no | 50 by default, at most 200. |

Yields `{ id: string; first_name?: string; last_name?: string; starred?: boolean; contact_book?: string; deleted?: boolean; modified_at?: integer }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hook-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/missive`.
