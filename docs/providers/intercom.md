# Intercom

Generated from [`src/catalogue/intercom.ts`](../../src/catalogue/intercom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `intercom`, imported from `0-integrations/catalogue/intercom`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.intercom.com/docs/references/rest-api/api.intercom.io/admins/identifyadmin
- Base URL: `https://api.intercom.io`

## Sign-in

### OAuth 2

The person consents at `https://{appHost}/oauth`; the code is exchanged at `https://api.intercom.io/auth/eagle/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `appHost` | Region | the person | `app.intercom.com` | `app.intercom.com`, `app.eu.intercom.com`, `app.au.intercom.com` | Where the workspace is hosted: the US, the EU or Australia. A person who signs in with Google must pick their own region. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.intercom.io/auth/eagle/token`.
- Revoke: none declared.

```ts
import { intercom } from '0-integrations/catalogue/intercom';

// In integrations({ ... }):
entries: [intercom],
oauth: { intercom: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/intercom; the person starts with a form posted to https://app.example.com/api/integrations/connect/intercom.
const api = await app.open(intercom, connectionId, owner);
const answer = await api?.conversations.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.intercom.io` | `api.intercom.io`, `api.eu.intercom.io`, `api.au.intercom.io` | Where the workspace is hosted: the US, the EU or Australia. |
| `accessToken` | Access token | the person, secret |  |  | For your own Intercom workspace: the Access Token in your app's Configure > Authentication section in the Developer Hub, the app with the Read one admin, Read conversations, Write conversations and Read and list users and companies permissions. It reaches the conversations of the teammate who installed the app. Intercom requires OAuth for an app that reaches other people's workspaces. |

```ts
import { intercom } from '0-integrations/catalogue/intercom';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(intercom, 'key')],

// The person's form posts { secret: { accessToken }, values: { apiHost } } to https://app.example.com/api/integrations/connect/intercom.
const api = await app.open(intercom, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/listconversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 150. |

Returns an object with `conversations` (a list, each an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer)).

Paged (`cursor`): a walk reads the records at `conversations`.

### `conversations.search`

`POST /conversations/search` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/searchconversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | A filter (field, operator, value), or AND or OR over a list of filters. |
| `pagination` | body | an object with `per_page?` (an integer) | no | per_page: 20 by default, at most 150. |

Returns an object with `conversations` (a list, each an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer)), `pages?` (an object with `next?` (an object with `starting_after?` (a string))).

Paged (`cursor`): a walk reads the records at `conversations`.

### `conversations.get`

`GET /conversations/{conversation_id}` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/retrieveconversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer), `conversation_parts?` (an object with `conversation_parts` (a list, each an object with `id` (a string), `part_type?` (a string), `body?` (any JSON value), `created_at?` (an integer))), or null when it is not found.

### `conversations.update`

`PUT /conversations/{conversation_id}` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/updateconversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `read` | body | a boolean | no | Marks the conversation as read. |
| `company_id` | body | a string, or null | no | The company's Intercom id; null removes it. |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

### `replies.create`

`POST /conversations/{conversation_id}/reply` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/replyconversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `message_type` | body | a string, one of `comment`, `note` | yes | comment reaches the customer; note keeps the reply internal, for teammates. |
| `type` | body | `admin` | yes | admin: a teammate replies. |
| `admin_id` | body | a string | yes | The teammate who replies. |
| `body` | body | a string | yes |  |
| `skip_notifications` | body | a boolean | no | true sends no notifications. |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

### `contacts.list`

`GET /contacts` · [docs](https://developers.intercom.com/docs/references/rest-api/api.intercom.io/contacts/listcontacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 10 by default, at most 150. |

Returns an object with `data` (a list, each an object with `id` (a string), `role?` (a string), `email?` (a string), `name?` (a string), `external_id?` (a string), `created_at?` (an integer), `updated_at?` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-hub-signature` header after `sha1=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/intercom` once `webhooks: { secrets: { intercom: secret } }` holds the secret.
