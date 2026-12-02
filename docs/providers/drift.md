# Drift

Generated from [`src/catalogue/drift.ts`](../../src/catalogue/drift.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://devdocs.drift.com/docs/authentication-and-scopes>
- Id: `drift`, imported from `0-integrations/catalogue/drift`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://driftapi.com`
- The `list` base: `https://api.drift.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.drift` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://dev.drift.com/authorize`; the code is exchanged at `https://driftapi.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “An admin of the Drift organization connects it. It reaches everything the app's scopes allow, set on the app's OAuth \& Permissions page.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/drift`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://driftapi.com/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(drift, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation\_read and conversation\_write scopes; the token reaches everything its scopes allow. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations/list` on the `list` base (`https://api.drift.com`) · [docs](<https://devdocs.drift.com/docs/list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100, 25 by default. |

Yields each record: an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer).

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversationId}` · [docs](<https://devdocs.drift.com/docs/retrieve-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer)), or `null` when it is not found.

### `api.conversations.create(…)`

`POST /conversations/new` · [docs](<https://devdocs.drift.com/docs/creating-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `message` | body | an object with `body` (a string) | yes | The first message, as HTML. |

Returns an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer).

### `api.messages.list(…)`

`GET /conversations/{conversationId}/messages` · [docs](<https://devdocs.drift.com/docs/retrieve-a-conversations-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Yields each record: an object with `id` (an integer), `conversationId?` (an integer), `type?` (a string), `body?` (any JSON value), `author?` (an object with `id?` (an integer), `type?` (a string), `bot?` (a boolean)), `createdAt?` (an integer).

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /conversations/{conversationId}/messages` · [docs](<https://devdocs.drift.com/docs/creating-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `type` | body | a string, one of `chat`, `private_note` | yes | chat is public; private\_note keeps the message internal. |
| `body` | body | a string | no | HTML: \<b\>, \<em\> and \<a\> are kept. |

Returns an object with `data` (an object with `messages` (a list, each an object with `id` (an integer), `conversationId?` (an integer), `type?` (a string), `body?` (any JSON value), `author?` (an object with `id?` (an integer), `type?` (a string), `bot?` (a boolean)), `createdAt?` (an integer))).

## Webhook

The `x-verification-token` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/drift`.
