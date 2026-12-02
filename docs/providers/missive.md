# Missive

Generated from [`src/catalogue/missive.ts`](../../src/catalogue/missive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `missive`, imported from `0-integrations/catalogue/missive`
- Categories: mail, support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://missiveapp.com/docs/developers/rest-api
- Base URL: `https://public.missiveapp.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | Create it in Missive's preferences, API tab, Create a new token; your organization needs the Productive plan. The token is yours and reaches every account you can open in Missive. |

```ts
import { missive } from '0-integrations/catalogue/missive';

// In integrations({ ... }):
entries: [missive],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/missive.
const api = await app.open(missive, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversations)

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
| `until` | query | an integer | no | The last_activity_at of the oldest conversation of the page before. |

Give every argument of at least one set: `inbox`; or `all`; or `assigned`; or `closed`; or `snoozed`; or `flagged`; or `trashed`; or `junked`; or `drafts`; or `shared_label`; or `team_inbox`; or `team_closed`; or `team_all`.

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `conversations.get`

`GET /conversations/{id}` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#get-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `sharedLabels.list`

`GET /shared_labels` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#list-shared-labels)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `shared_labels` (a list, each an object with `id` (a string), `name` (a string), `name_with_parent_names` (a string), `organization` (a string), `color?` (a string), `parent?` (a string)).

Paged (`offset`): a walk reads the records at `shared_labels`.

### `drafts.create`

`POST /drafts` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#create-a-draft)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | an object with `subject?` (a string), `body?` (a string), `from_field?` (an object with `address` (a string), `name?` (a string)), `to_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `cc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `bcc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `conversation?` (a string) | yes | An email draft: from_field must be one of your aliases; conversation appends it to that conversation. |

Returns the answer as the provider sends it: the entry declares no shape.

### `messages.create`

`POST /drafts` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#send-a-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `drafts` | body | an object with `send` (`true`), `subject?` (a string), `body?` (a string), `from_field?` (an object with `address` (a string)), `to_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `cc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `bcc_fields?` (a list, each an object with `address` (a string), `name?` (a string)), `conversation?` (a string) | yes | An email sent at once: from_field must be one of your aliases; conversation sends it as a reply in that conversation. |

Returns the answer as the provider sends it: the entry declares no shape.

### `conversations.update`

`PATCH /conversations/{id}` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#update-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `conversations` | body | a list, each an object with `id` (a string), `subject?` (a string), `close?` (a boolean), `reopen?` (a boolean), `add_to_inbox?` (a boolean), `organization?` (a string), `add_assignees?` (a list, each a string), `remove_assignees?` (a list, each a string), `add_shared_labels?` (a list, each a string), `remove_shared_labels?` (a list, each a string), `team?` (a string), `add_to_team_inbox?` (a boolean) | yes | One object, its id the path's; no post is created (system events can still appear; label change rules still run). organization is required with add_assignees, remove_assignees or add_shared_labels; team with add_to_team_inbox. |

Returns an object with `conversations` (a list, each an object with `id` (a string), `subject?` (a string), `latest_message_subject?` (a string), `messages_count?` (an integer), `created_at?` (an integer), `last_activity_at?` (an integer), `web_url?` (a string)).

### `messages.list`

`GET /conversations/{id}/messages` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#list-conversation-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `limit` | query | an integer | no | 10 by default, at most 10. |
| `until` | query | an integer | no | The delivered_at of the oldest message of the page before. |

Returns an object with `messages` (a list, each an object with `id` (a string), `type?` (a string), `subject?` (a string), `preview?` (a string), `from_field?` (an object with `name?` (a string), `address?` (a string)), `delivered_at?` (an integer), `created_at?` (an integer), `updated_at?` (an integer)).

### `contacts.list`

`GET /contacts` · [docs](https://missiveapp.com/docs/developers/rest-api/endpoints#list-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_book` | query | a string | yes | A contact book id. |
| `search` | query | a string | no | Matched against every contact info: name, email, phone, organization. |
| `modified_since` | query | an integer | no | A Unix time: contacts modified or created since. |
| `limit` | query | an integer | no | 50 by default, at most 200. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `starred?` (a boolean), `contact_book?` (a string), `deleted?` (a boolean), `modified_at?` (an integer)).

Paged (`offset`): a walk reads the records at `contacts`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hook-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/missive` once `webhooks: { secrets: { missive: secret } }` holds the secret.
