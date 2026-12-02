# Kustomer (user)

Generated from [`src/catalogue/kustomeruser.ts`](../../src/catalogue/kustomeruser.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.kustomer.com/docs/get-started/oauth>
- Id: `kustomeruser`, imported from `0-integrations/catalogue/kustomeruser`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{org}.api.kustomerapp.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.kustomeruser` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{org}.kustomerapp.com/oauth/authorize`; the code is exchanged at `https://{org}.api.kustomerapp.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `org` | Kustomer org | the person |  |  | The subdomain you sign in at: acme in acme.kustomerapp.com. |

Before consenting, the person reads: “An admin of your Kustomer org first installs the app there (Settings › Apps › App Directory). It then acts as you: what it does appears under your name, and never goes beyond what you may do yourself. Its scopes, Kustomer's customer, conversation and message roles with no action, cover every action on those records: reading, creating, updating and deleting customers, conversations and messages, not only the reads this connection makes. It stays connected with a refresh token.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/kustomeruser`.
- Scopes asked: `org.permission.conversation`, `org.permission.message`, `org.permission.customer`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://{org}.api.kustomerapp.com/oauth/token`.
- Revoke: a call carrying the access token, `DELETE /auth/tokens/current`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Yields each record: an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{id}` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversation-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))), or `null` when it is not found.

### `api.messages.list(…)`

`GET /conversations/{id}/messages` · [docs](<https://developer.kustomer.com/api/core-resources/get-messages-by-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Yields each record: an object with `id` (a string), `attributes` (an object with `channel` (a string), `direction` (a string), `preview` (a string), `status?` (a string), `sentAt` (a string), `createdAt` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.kustomer.com/api/core-resources/get-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000. |

Yields each record: an object with `id` (a string), `attributes` (an object with `name` (a string), `emails?` (a list, each an object with `email?` (a string)), `phones?` (a list, each an object with `phone?` (a string)), `createdAt` (a string), `updatedAt` (a string)).

Paged (`nextUrl`), read with `for await`.
