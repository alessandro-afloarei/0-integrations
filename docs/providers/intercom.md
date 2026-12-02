# Intercom

Generated from [`src/catalogue/intercom.ts`](../../src/catalogue/intercom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.intercom.com/docs/references/rest-api/api.intercom.io/admins/identifyadmin>
- Id: `intercom`, imported from `0-integrations/catalogue/intercom`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.intercom.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.intercom` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{appHost}/oauth`; the code is exchanged at `https://api.intercom.io/auth/eagle/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `appHost` | Region | the person | `app.intercom.com` | `app.intercom.com`, `app.eu.intercom.com`, `app.au.intercom.com` | Where the workspace is hosted: the US, the EU or Australia. A person who signs in with Google must pick their own region. |

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/intercom`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.intercom.io/auth/eagle/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(intercom, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

This sign-in calls `https://{apiHost}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.intercom.io` | `api.intercom.io`, `api.eu.intercom.io`, `api.au.intercom.io` | Where the workspace is hosted: the US, the EU or Australia. |
| `accessToken` | Access token | the person, secret |  |  | For your own Intercom workspace: the Access Token in your app's Configure \> Authentication section in the Developer Hub, the app with the Read one admin, Read conversations, Write conversations and Read and list users and companies permissions. It reaches the conversations of the teammate who installed the app. Intercom requires OAuth for an app that reaches other people's workspaces. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/listconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 150. |

Yields each record: an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

Paged (`cursor`), read with `for await`.

### `api.conversations.search(…)`

`POST /conversations/search` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/searchconversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | A filter (field, operator, value), or AND or OR over a list of filters. |
| `pagination` | body | an object with `per_page?` (an integer) | no | per\_page: 20 by default, at most 150. |

Yields each record: an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversation_id}` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/retrieveconversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer), `conversation_parts?` (an object with `conversation_parts` (a list, each an object with `id` (a string), `part_type?` (a string), `body?` (any JSON value), `created_at?` (an integer))), or `null` when it is not found.

### `api.conversations.update(…)`

`PUT /conversations/{conversation_id}` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/updateconversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `read` | body | a boolean | no | Marks the conversation as read. |
| `company_id` | body | a string, or null | no | The company's Intercom id; null removes it. |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

### `api.replies.create(…)`

`POST /conversations/{conversation_id}/reply` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/conversations/replyconversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversation_id` | path | a string | yes |  |
| `message_type` | body | a string, one of `comment`, `note` | yes | comment reaches the customer; note keeps the reply internal, for teammates. |
| `type` | body | `admin` | yes | admin: a teammate replies. |
| `admin_id` | body | a string | yes | The teammate who replies. |
| `body` | body | a string | yes |  |
| `skip_notifications` | body | a boolean | no | true sends no notifications. |

Returns an object with `id` (a string), `title?` (a string), `state?` (a string), `priority?` (a string), `admin_assignee_id?` (an integer), `created_at?` (an integer), `updated_at?` (an integer).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.intercom.com/docs/references/rest-api/api.intercom.io/contacts/listcontacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 10 by default, at most 150. |

Yields each record: an object with `id` (a string), `role?` (a string), `email?` (a string), `name?` (a string), `external_id?` (a string), `created_at?` (an integer), `updated_at?` (an integer).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-hub-signature` header after `sha1=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/intercom`.
