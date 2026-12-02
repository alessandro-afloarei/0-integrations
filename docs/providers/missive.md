# Missive

Generated from [`src/catalogue/missive.ts`](../../src/catalogue/missive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://missiveapp.com/docs/developers/rest-api>
- Id: `missive`, imported from `0-integrations/catalogue/missive`
- Categories: mail, support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public.missiveapp.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | Create it in Missive's preferences, API tab, Create a new token; your organization needs the Productive plan. The token is yours and reaches every account you can open in Missive. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox` | query | a boolean | no |  |
| `all` | query | a boolean | no |  |
| `assigned` | query | a boolean | no |  |
| `closed` | query | a boolean | no |  |
| `snoozed` | query | a boolean | no |  |
| `flagged` | query | a boolean | no |  |
| `trashed` | query | a boolean | no |  |
| `junked` | query | a boolean | no |  |
| `drafts` | query | a boolean | no |  |
| `shared_label` | query | a string | no |  |
| `team_inbox` | query | a string | no |  |
| `team_closed` | query | a string | no |  |
| `team_all` | query | a string | no |  |
| `limit` | query | an integer | no | 25 by default, at most 50. |
| `until` | query | an integer | no | The last\_activity\_at of the oldest conversation of the page before. |

Give every argument of at least one set: `inbox`; or `all`; or `assigned`; or `closed`; or `snoozed`; or `flagged`; or `trashed`; or `junked`; or `drafts`; or `shared_label`; or `team_inbox`; or `team_closed`; or `team_all`.

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `api.conversations.get(…)`

`GET /conversations/{id}` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#get-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `api.sharedLabels.list(…)`

`GET /shared_labels` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-shared-labels>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Yields each record: an object with `id` (a string), `name` (a string), `name_with_parent_names` (a string), `organization` (a string), `color?` (a string), `parent?` (a string).

Paged (`offset`), read with `for await`.

### `api.drafts.create(…)`

`POST /drafts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#create-a-draft>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | an object with `subject?` (a string), `body?` (a string), `from_field?` (an object with `address` (a string), `name?` (a string)), `to_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `cc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `bcc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `conversation?` (a string) | yes | An email draft: from\_field must be one of your aliases; conversation appends it to that conversation. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.messages.create(…)`

`POST /drafts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#send-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | an object with `send` (`true`), `subject?` (a string), `body?` (a string), `from_field?` (an object with `address` (a string)), `to_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `cc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `bcc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `conversation?` (a string) | yes | An email sent at once: from\_field must be one of your aliases; conversation sends it as a reply in that conversation. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.conversations.update(…)`

`PATCH /conversations/{id}` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#update-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `conversations` | body | a list, each an object with `id` (a string), `subject?` (a string), `close?` (a boolean), `reopen?` (a boolean), `add_to_inbox?` (a boolean), `organization?` (a string), `add_assignees?` (a list, each a string), `remove_assignees?` (a list, each a string), `add_shared_labels?` (a list, each a string), `remove_shared_labels?` (a list, each a string), `team?` (a string), `add_to_team_inbox?` (a boolean) | yes | One object, its id the path's; no post is created (system events can still appear; label change rules still run). organization is required with add\_assignees, remove\_assignees or add\_shared\_labels; team with add\_to\_team\_inbox. |

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `api.messages.list(…)`

`GET /conversations/{id}/messages` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversation-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `limit` | query | an integer | no | 10 by default, at most 10. |
| `until` | query | an integer | no | The delivered\_at of the oldest message of the page before. |

Returns an object with `messages` (a list, each an object with `id` (a string), `type?` (a string), `subject?` (a string), `preview?` (a string), `from_field?` (an object with `name?` (a string), `address?` (a string)), `delivered_at?` (an integer), `created_at?` (an integer), `updated_at?` (an integer)).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://missiveapp.com/docs/developers/rest-api/endpoints#list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_book` | query | a string | yes | A contact book id. |
| `search` | query | a string | no | Matched against every contact info: name, email, phone, organization. |
| `modified_since` | query | an integer | no | A Unix time: contacts modified or created since. |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `starred?` (a boolean), `contact_book?` (a string), `deleted?` (a boolean), `modified_at?` (an integer).

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hook-signature` header after `sha256=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/missive`.
