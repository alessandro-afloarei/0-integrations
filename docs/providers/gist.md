# Gist

Generated from [`src/catalogue/gist.ts`](../../src/catalogue/gist.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `gist`, imported from `0-integrations/catalogue/gist`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.getgist.com/docs/working-with-oauth
- Base URL: `https://api.getgist.com`

## Sign-in

### OAuth 2

The person consents at `https://app.getgist.com/oauth/authorize`; the code is exchanged at `https://api.getgist.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Gist workspace, from Integration Settings: Gist asks an app for other workspaces to connect with OAuth 2. Webhooks are on Gist's Premium plans: in Settings, API, Webhooks, add an x-webhook-token request header holding a secret of your own, and give the app the same secret. The header shows only that the sender knows the secret: nothing signs the body. |

Before consenting, the person reads: “Webhooks are on Gist's Premium plans: to receive them, in Settings, API, Webhooks, add an x-webhook-token request header holding a secret of your own, and give this app the same secret. The header shows only that the sender knows the secret: nothing signs the body.”

- Scopes asked: `read_conversations`, `write_conversations`, `read_bulk_contacts`.
- Refresh: a grant with a refresh token is refreshed at `https://api.getgist.com/oauth/token`.
- Revoke: none declared.

```ts
import { gist } from '0-integrations/catalogue/gist';

// In integrations({ ... }):
entries: [gist],
oauth: { gist: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/gist; the person starts with a form posted to https://app.example.com/api/integrations/connect/gist.
const api = await app.open(gist, connectionId, owner);
const answer = await api?.conversations.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Gist workspace, from Integration Settings: Gist asks an app for other workspaces to connect with OAuth 2. Webhooks are on Gist's Premium plans: in Settings, API, Webhooks, add an x-webhook-token request header holding a secret of your own, and give the app the same secret. The header shows only that the sender knows the secret: nothing signs the body. |

```ts
import { gist } from '0-integrations/catalogue/gist';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(gist, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/gist.
const api = await app.open(gist, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://developers.getgist.com/api/#list-all-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order` | query | a string, one of `asc`, `desc` | no | desc by default. |
| `status` | query | a string, one of `all`, `open`, `closed`, `snoozed` | no | all by default. |
| `order_by` | query | a string, one of `created_at`, `updated_at`, `waiting_longest` | no |  |
| `page` | query | an integer | no | 1 by default. |

Returns the answer as the provider sends it: the entry declares no shape.

### `conversations.search`

`POST /conversations/search` · [docs](https://developers.getgist.com/api/#search-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order` | query | a string, one of `asc`, `desc` | no | desc by default. |
| `status` | query | a string, one of `all`, `open`, `closed`, `snoozed` | no | all by default. |
| `order_by` | query | a string, one of `created_at`, `updated_at`, `waiting_longest` | no |  |
| `page` | query | an integer | no | 1 by default. |
| `filter_query` | body | a list, each an object with `criteria` (a list, each an object with `key` (a string), `operator` (a string), `value` (any JSON value)) | no | Criteria joined by AND, each a list of conditions joined by OR. |

Returns the answer as the provider sends it: the entry declares no shape.

### `conversations.get`

`GET /conversations/{conversation_id}` · [docs](https://developers.getgist.com/api/#retrieve-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |

Returns an object with `conversation` (an object with `id` (an integer), `title?` (a string), `channel?` (a string), `state?` (a string), `open?` (a boolean), `created_at?` (an integer), `updated_at?` (an integer), `assignee?` (any JSON value)), or null when it is not found.

### `conversations.update`

`PATCH /conversations/{conversation_id}` · [docs](https://developers.getgist.com/api/#update-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `title` | body | a string | no |  |
| `custom_properties` | body | any JSON value | no |  |
| `state` | body | a string, one of `open`, `closed` | no | Closes or reopens the conversation; give teammate_id, or type `bot`, with it. |
| `teammate_id` | body | a string | no | The teammate who closes or reopens the conversation: with state, give this or type `bot`. |
| `type` | body | `bot` | no | A bot closes or reopens the conversation, not a teammate: with state, give this or teammate_id. |

Returns an object with `conversation` (an object with `id` (an integer), `title?` (a string), `channel?` (a string), `state?` (a string), `open?` (a boolean), `created_at?` (an integer), `updated_at?` (an integer), `assignee?` (any JSON value)).

### `messages.list`

`GET /conversations/{conversation_id}/messages` · [docs](https://developers.getgist.com/api/#retrieve-all-messages-within-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `page` | query | an integer | no | 1 by default. |
| `per_page` | query | an integer | no | 50 by default, at most 60. |
| `with_notes` | query | a boolean | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `messages.create`

`POST /conversations/{conversation_id}/messages` · [docs](https://developers.getgist.com/api/#reply-to-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | an integer | yes |  |
| `message_type` | body | a string, one of `reply`, `note` | yes | `note` keeps the message internal: notes are not visible to the contact. |
| `from` | body | an object with `type` (`teammate`), `teammate_id` (a string) | yes | teammate_id is the teammate who writes: the agent the page requires the request to name. |
| `body` | body | a string | yes |  |

Returns an object with `message` (an object with `id` (an integer), `conversation_id?` (an integer), `message_type?` (a string), `is_inbound?` (a boolean), `channel?` (a string), `created_at?` (an integer), `body?` (any JSON value), `author?` (an object with `type?` (a string), `id?` (an integer))).

### `contacts.list`

`GET /contacts` · [docs](https://developers.getgist.com/api/#list-all-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 50 by default, at most 60. |
| `order` | query | a string, one of `asc`, `desc` | no |  |
| `order_by` | query | a string, one of `last_seen_at`, `created_at`, `updated_at`, `signed_up_at` | no |  |
| `email_like` | query | a string | no |  |

Returns an object with `contacts` (a list, each an object with `id` (any JSON value), `type?` (a string), `name?` (a string), `email?` (a string), `user_id?` (any JSON value), `created_at?` (an integer), `updated_at?` (an integer), `last_seen_at?` (an integer)).

Paged (`nextUrl`): a walk reads the records at `contacts`.

## Webhook

The `x-webhook-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/gist` once `webhooks: { secrets: { gist: secret } }` holds the secret.
