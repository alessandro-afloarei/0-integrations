# Drift

Generated from [`src/catalogue/drift.ts`](../../src/catalogue/drift.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `drift`, imported from `0-integrations/catalogue/drift`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://devdocs.drift.com/docs/authentication-and-scopes
- Base URL: `https://driftapi.com`

## Sign-in

### OAuth 2

The person consents at `https://dev.drift.com/authorize`; the code is exchanged at `https://driftapi.com/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation_read and conversation_write scopes; the token reaches everything its scopes allow. |

Before consenting, the person reads: “An admin of the Drift organization connects it. It reaches everything the app's scopes allow, set on the app's OAuth & Permissions page.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://driftapi.com/oauth2/token`.
- Revoke: none declared.

```ts
import { drift } from '0-integrations/catalogue/drift';

// In integrations({ ... }):
entries: [drift],
oauth: { drift: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/drift; the person starts with a form posted to https://app.example.com/api/integrations/connect/drift.
const api = await app.open(drift, connectionId, owner);
const answer = await api?.conversations.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation_read and conversation_write scopes; the token reaches everything its scopes allow. |

```ts
import { drift } from '0-integrations/catalogue/drift';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(drift, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/drift.
const api = await app.open(drift, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations/list` on the `list` base · [docs](https://devdocs.drift.com/docs/list-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100, 25 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `conversations.get`

`GET /conversations/{conversationId}` · [docs](https://devdocs.drift.com/docs/retrieve-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer)), or null when it is not found.

### `conversations.create`

`POST /conversations/new` · [docs](https://devdocs.drift.com/docs/creating-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `message` | body | an object with `body` (a string) | yes | The first message, as HTML. |

Returns an object with `id` (an integer), `status?` (a string), `contactId?` (an integer), `inboxId?` (an integer), `participants?` (a list, each an integer), `createdAt?` (an integer), `updatedAt?` (an integer).

### `messages.list`

`GET /conversations/{conversationId}/messages` · [docs](https://devdocs.drift.com/docs/retrieve-a-conversations-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `data` (an object with `messages` (a list, each an object with `id` (an integer), `conversationId?` (an integer), `type?` (a string), `body?` (any JSON value), `author?` (an object with `id?` (an integer), `type?` (a string), `bot?` (a boolean)), `createdAt?` (an integer))).

Paged (`cursor`): a walk reads the records at `data.messages`.

### `messages.create`

`POST /conversations/{conversationId}/messages` · [docs](https://devdocs.drift.com/docs/creating-a-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `type` | body | a string, one of `chat`, `private_note` | yes | chat is public; private_note keeps the message internal. |
| `body` | body | a string | no | HTML: <b>, <em> and <a> are kept. |

Returns an object with `data` (an object with `messages` (a list, each an object with `id` (an integer), `conversationId?` (an integer), `type?` (a string), `body?` (any JSON value), `author?` (an object with `id?` (an integer), `type?` (a string), `bot?` (a boolean)), `createdAt?` (an integer))).

## Webhook

The `x-verification-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/drift` once `webhooks: { secrets: { drift: secret } }` holds the secret.
