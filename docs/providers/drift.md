# Drift

Generated from [`src/catalogue/drift.ts`](../../src/catalogue/drift.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://devdocs.drift.com/docs/authentication-and-scopes>
- Import: `import { drift } from '0-integrations/catalogue/drift'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://driftapi.com`
- Base `list`: `https://api.drift.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.drift` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://dev.drift.com/authorize`; the code is exchanged at `https://driftapi.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “An admin of the Drift organization connects it. It reaches everything the app's scopes allow, set on the app's OAuth \& Permissions page.”

- Redirect URI: `<baseUrl>/callback/drift`.
- Scopes: none.
- Refresh: `https://driftapi.com/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(drift, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation\_read and conversation\_write scopes; the token reaches everything its scopes allow. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations/list` on the `list` base (`https://api.drift.com`) · [docs](<https://devdocs.drift.com/docs/list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | At most 100, 25 by default. |

Yields `{ id: integer; status?: string; contactId?: integer; inboxId?: integer; participants?: integer[]; createdAt?: integer; updatedAt?: integer }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversationId}` · [docs](<https://devdocs.drift.com/docs/retrieve-a-conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Returns `{ data: { id: integer; status?: string; contactId?: integer; inboxId?: integer; participants?: integer[]; createdAt?: integer; updatedAt?: integer } }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /conversations/new` · [docs](<https://devdocs.drift.com/docs/creating-a-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `message` | body | `{ body: string }` | yes | The first message, as HTML. |

Returns `{ id: integer; status?: string; contactId?: integer; inboxId?: integer; participants?: integer[]; createdAt?: integer; updatedAt?: integer }`.

### `api.messages.list(…)`

`GET /conversations/{conversationId}/messages` · [docs](<https://devdocs.drift.com/docs/retrieve-a-conversations-messages>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `conversationId` | path | `integer` | yes |

Yields `{ id: integer; conversationId?: integer; type?: string; body?: unknown; author?: { id?: integer; type?: string; bot?: boolean }; createdAt?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /conversations/{conversationId}/messages` · [docs](<https://devdocs.drift.com/docs/creating-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | `integer` | yes |  |
| `type` | body | `string` (`chat`, `private_note`) | yes | chat is public; private\_note keeps the message internal. |
| `body` | body | `string` | no | HTML: \<b\>, \<em\> and \<a\> are kept. |

Returns `{ data: { messages: { id: integer; conversationId?: integer; type?: string; body?: unknown; author?: { id?: integer; type?: string; bot?: boolean }; createdAt?: integer }[] } }`.

## Webhook

Header `x-verification-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/drift`.
