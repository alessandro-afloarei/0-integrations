# Pylon

Generated from [`src/catalogue/pylon.ts`](../../src/catalogue/pylon.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.usepylon.com/pylon-docs/developer/api/authentication>
- Import: `import { pylon } from '0-integrations/catalogue/pylon'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.usepylon.com` | `api.usepylon.com`, `api.eu.usepylon.com` | Where your Pylon tenant is hosted: api.usepylon.com for the US, api.eu.usepylon.com for the EU (a token starting pylon\_api\_eu\_). |
| `apiToken` | API token | the user, secret |  |  | Only Admins create API tokens, in Settings \> Integrations \& dev \> API. A token can do what its role (or the user or bot it acts as) can; there are no separate scopes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.issues.list(…)`

`GET /issues` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#get-issues>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_time` | query | `string` | yes | RFC 3339; issues created from this time (inclusive), at most 365 days before end\_time. |
| `end_time` | query | `string` | yes | RFC 3339; issues created before this time (exclusive). |
| `limit` | query | `integer` | no | 20000 by default, at most 20000. |

Yields `{ id: string; title: string; state: string; link: string; account?: { id: string }; requester?: { id: string; email?: string }; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.issues.search(…)`

`POST /issues/search` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#post-issues-search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `unknown` | no | A search filter: `field`, `operator` and `value`, or `subfilters`. |
| `search_text` | body | `string` | no |  |
| `limit` | body | `integer` | no | 100 by default, 1 to 1000. |

Yields `{ id: string; title: string; state: string; link: string; account?: { id: string }; requester?: { id: string; email?: string }; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.issues.get(…)`

`GET /issues/{id}` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#get-issues-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; title: string; state: string; link: string; account?: { id: string }; requester?: { id: string; email?: string }; created_at: string; updated_at: string } }`.

### `api.issues.create(…)`

`POST /issues` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#post-issues>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | `string` | yes |  |
| `body_html` | body | `string` | yes |  |
| `account_id` | body | `string` | no |  |
| `requester_id` | body | `string` | no |  |
| `requester_email` | body | `string` | no | A contact is found or created for it. |
| `requester_name` | body | `string` | no |  |
| `assignee_id` | body | `string` | no |  |
| `team_id` | body | `string` | no |  |
| `priority` | body | `string` (`urgent`, `high`, `medium`, `low`) | no |  |
| `tags` | body | `string[]` | no |  |
| `destination_metadata` | body | `{ destination: string; email?: string; slack_channel_id?: string; chat_widget_app_id?: string }` | no | `email`, `slack` or `in_app_chat` deliver the first message to the requester; `customer_portal` makes it customer-visible with no external delivery (`sms` and `whatsapp` need fields this entry does not declare). Left out, or `internal`, the first message is an internal note and no customer is contacted. |

Require at least one set: `account_id`; or `requester_id`; or `requester_email`.

Returns `{ data: { id: string; title: string; state: string; link: string; account?: { id: string }; requester?: { id: string; email?: string }; created_at: string; updated_at: string } }`.

### `api.issues.update(…)`

`PATCH /issues/{id}` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#patch-issues-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `title` | body | `string` | no |  |
| `state` | body | `string` | no | `new`, `waiting_on_you`, `waiting_on_customer`, `on_hold`, `closed`, or a custom status slug. |
| `assignee_id` | body | `string` | no | An empty string unassigns the issue. |
| `team_id` | body | `string` | no |  |
| `tags` | body | `string[]` | no |  |
| `tags_apply_mode` | body | `string` (`append_only`, `remove_only`, `replace`) | no |  |

Returns `{ data: { id: string; title: string; state: string; link: string; account?: { id: string }; requester?: { id: string; email?: string }; created_at: string; updated_at: string } }`.

### `api.messages.list(…)`

`GET /issues/{id}/messages` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#get-issues-id-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | At most 1000; left out, every message comes in one page. |
| `public_only` | query | `boolean` | no | Only customer-visible messages, no internal notes. |

Yields `{ id: string; message_html: unknown; is_private: boolean; source: string; thread_id?: string; timestamp: string }`.

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /issues/{id}/reply` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#post-issues-id-reply>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `body_html` | body | `string` | yes |  |
| `message_id` | body | `string` | yes | The customer-visible message to reply to: its top-level `id` from messages.list. |
| `email_info` | body | `{ to_emails?: string[]; cc_emails?: string[]; bcc_emails?: string[] }` | no | Required in an email conversation: at least one recipient. |

Returns `{ data: { id: string; issue_id: string } }`.

### `api.notes.create(…)`

`POST /issues/{id}/note` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#post-issues-id-note>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `body_html` | body | `string` | yes |  |
| `thread_id` | body | `string` | no | The internal thread to post to; not with message\_id. |
| `message_id` | body | `string` | no | An internal note whose thread receives the note; not with thread\_id. |
| `email_info` | body | `{ to_emails?: string[]; cc_emails?: string[]; bcc_emails?: string[] }` | no | Required on an internal email thread, whose notes are sent as email. |

Returns `{ data: { id: string; issue_id: string } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/contacts#get-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, less than 1000. |

Yields `{ id: string; name: string; email?: string; emails?: string[]; primary_phone_number?: string; account?: { id: string } }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.search(…)`

`POST /contacts/search` · [docs](<https://docs.usepylon.com/pylon-docs/developer/api/api-reference/contacts#post-contacts-search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `unknown` | no | A search filter: `field`, `operator` and `value`, or `subfilters`. |
| `search_text` | body | `string` | no |  |
| `limit` | body | `integer` | no | 100 by default, 1 to 1000. |

Yields `{ id: string; name: string; email?: string; emails?: string[]; primary_phone_number?: string; account?: { id: string } }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-pylon-signature-v2`.
Timestamp in `x-pylon-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/pylon`.
