# Pylon

Generated from [`src/catalogue/pylon.ts`](../../src/catalogue/pylon.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `pylon`, imported from `0-integrations/catalogue/pylon`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.usepylon.com/pylon-docs/developer/api/authentication
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.usepylon.com` | `api.usepylon.com`, `api.eu.usepylon.com` | Where your Pylon tenant is hosted: api.usepylon.com for the US, api.eu.usepylon.com for the EU (a token starting pylon_api_eu_). |
| `apiToken` | API token | the person, secret |  |  | Only Admins create API tokens, in Settings > Integrations & dev > API. A token can do what its role (or the user or bot it acts as) can; there are no separate scopes. |

```ts
import { pylon } from '0-integrations/catalogue/pylon';

// In integrations({ ... }):
entries: [pylon],

// The person's form posts { secret: { apiToken }, values: { apiHost } } to https://app.example.com/api/integrations/connect/pylon.
const api = await app.open(pylon, connectionId, owner);
const answer = await api?.issues.list({ start_time: …, end_time: … });
```

## Operations

A key ending in `?` may be missing or null.

### `issues.list`

`GET /issues` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#get-issues)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_time` | query | a string | yes | RFC 3339; issues created from this time (inclusive), at most 365 days before end_time. |
| `end_time` | query | a string | yes | RFC 3339; issues created before this time (exclusive). |
| `limit` | query | an integer | no | 20000 by default, at most 20000. |

Returns an object with `data` (a list, each an object with `id` (a string), `title` (a string), `state` (a string), `link` (a string), `account?` (an object with `id` (a string)), `requester?` (an object with `id` (a string), `email?` (a string)), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `issues.search`

`POST /issues/search` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#post-issues-search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | any JSON value | no | A search filter: `field`, `operator` and `value`, or `subfilters`. |
| `search_text` | body | a string | no |  |
| `limit` | body | an integer | no | 100 by default, 1 to 1000. |

Returns an object with `data` (a list, each an object with `id` (a string), `title` (a string), `state` (a string), `link` (a string), `account?` (an object with `id` (a string)), `requester?` (an object with `id` (a string), `email?` (a string)), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `issues.get`

`GET /issues/{id}` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#get-issues-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `title` (a string), `state` (a string), `link` (a string), `account?` (an object with `id` (a string)), `requester?` (an object with `id` (a string), `email?` (a string)), `created_at` (a string), `updated_at` (a string)).

### `issues.create`

`POST /issues` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#post-issues)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `body_html` | body | a string | yes |  |
| `account_id` | body | a string | no |  |
| `requester_id` | body | a string | no |  |
| `requester_email` | body | a string | no | A contact is found or created for it. |
| `requester_name` | body | a string | no |  |
| `assignee_id` | body | a string | no |  |
| `team_id` | body | a string | no |  |
| `priority` | body | a string, one of `urgent`, `high`, `medium`, `low` | no |  |
| `tags` | body | a list, each a string | no |  |
| `destination_metadata` | body | an object with `destination` (a string), `email?` (a string), `slack_channel_id?` (a string), `chat_widget_app_id?` (a string) | no | `email`, `slack` or `in_app_chat` deliver the first message to the requester; `customer_portal` makes it customer-visible with no external delivery (`sms` and `whatsapp` need fields this entry does not declare). Left out, or `internal`, the first message is an internal note and no customer is contacted. |

Give every argument of at least one set: `account_id`; or `requester_id`; or `requester_email`.

Returns an object with `data` (an object with `id` (a string), `title` (a string), `state` (a string), `link` (a string), `account?` (an object with `id` (a string)), `requester?` (an object with `id` (a string), `email?` (a string)), `created_at` (a string), `updated_at` (a string)).

### `issues.update`

`PATCH /issues/{id}` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/issues#patch-issues-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `state` | body | a string | no | `new`, `waiting_on_you`, `waiting_on_customer`, `on_hold`, `closed`, or a custom status slug. |
| `assignee_id` | body | a string | no | An empty string unassigns the issue. |
| `team_id` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `tags_apply_mode` | body | a string, one of `append_only`, `remove_only`, `replace` | no |  |

Returns an object with `data` (an object with `id` (a string), `title` (a string), `state` (a string), `link` (a string), `account?` (an object with `id` (a string)), `requester?` (an object with `id` (a string), `email?` (a string)), `created_at` (a string), `updated_at` (a string)).

### `messages.list`

`GET /issues/{id}/messages` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#get-issues-id-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `limit` | query | an integer | no | At most 1000; left out, every message comes in one page. |
| `public_only` | query | a boolean | no | Only customer-visible messages, no internal notes. |

Returns an object with `data` (a list, each an object with `id` (a string), `message_html` (any JSON value), `is_private` (a boolean), `source` (a string), `thread_id?` (a string), `timestamp` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `messages.create`

`POST /issues/{id}/reply` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#post-issues-id-reply)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `body_html` | body | a string | yes |  |
| `message_id` | body | a string | yes | The customer-visible message to reply to: its top-level `id` from messages.list. |
| `email_info` | body | an object with `to_emails?` (a list, each a string), `cc_emails?` (a list, each a string), `bcc_emails?` (a list, each a string) | no | Required in an email conversation: at least one recipient. |

Returns an object with `data` (an object with `id` (a string), `issue_id` (a string)).

### `notes.create`

`POST /issues/{id}/note` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/messages#post-issues-id-note)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `body_html` | body | a string | yes |  |
| `thread_id` | body | a string | no | The internal thread to post to; not with message_id. |
| `message_id` | body | a string | no | An internal note whose thread receives the note; not with thread_id. |
| `email_info` | body | an object with `to_emails?` (a list, each a string), `cc_emails?` (a list, each a string), `bcc_emails?` (a list, each a string) | no | Required on an internal email thread, whose notes are sent as email. |

Returns an object with `data` (an object with `id` (a string), `issue_id` (a string)).

### `contacts.list`

`GET /contacts` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/contacts#get-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, less than 1000. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `email?` (a string), `emails?` (a list, each a string), `primary_phone_number?` (a string), `account?` (an object with `id` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

### `contacts.search`

`POST /contacts/search` · [docs](https://docs.usepylon.com/pylon-docs/developer/api/api-reference/contacts#post-contacts-search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | any JSON value | no | A search filter: `field`, `operator` and `value`, or `subfilters`. |
| `search_text` | body | a string | no |  |
| `limit` | body | an integer | no | 100 by default, 1 to 1000. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `email?` (a string), `emails?` (a list, each a string), `primary_phone_number?` (a string), `account?` (an object with `id` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-pylon-signature-v2` header.
The timestamp, in the `x-pylon-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/pylon` once `webhooks: { secrets: { pylon: secret } }` holds the secret.
