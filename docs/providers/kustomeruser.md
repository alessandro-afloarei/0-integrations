# Kustomer (user)

Generated from [`src/catalogue/kustomeruser.ts`](../../src/catalogue/kustomeruser.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.kustomer.com/docs/get-started/oauth>
- Import: `import { kustomeruser } from '0-integrations/catalogue/kustomeruser'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{org}.api.kustomerapp.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.kustomeruser` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{org}.kustomerapp.com/oauth/authorize`; the code is exchanged at `https://{org}.api.kustomerapp.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `org` | Kustomer org | the user | The subdomain you sign in at: acme in acme.kustomerapp.com. |

Before consenting, the user reads: “An admin of your Kustomer org first installs the app there (Settings › Apps › App Directory). It then acts as you: what it does appears under your name, and never goes beyond what you may do yourself. Its scopes, Kustomer's customer, conversation and message roles with no action, cover every action on those records: reading, creating, updating and deleting customers, conversations and messages, not only the reads this connection makes. It stays connected with a refresh token.”

- Redirect URI: `<baseUrl>/callback/kustomeruser`.
- Scopes: `org.permission.conversation`, `org.permission.message`, `org.permission.customer`, `offline_access`.
- Refresh: `https://{org}.api.kustomerapp.com/oauth/token`.
- Revoke: `DELETE /auth/tokens/current` with the access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | At most 100 on most lists. |

Yields `{ id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{id}` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversation-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } } }` (or `null` on 404).

### `api.messages.list(…)`

`GET /conversations/{id}/messages` · [docs](<https://developer.kustomer.com/api/core-resources/get-messages-by-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `pageSize` | query | `integer` | no | At most 100 on most lists. |

Yields `{ id: string; attributes: { channel: string; direction: string; preview: string; status?: string; sentAt: string; createdAt: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.kustomer.com/api/core-resources/get-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000. |

Yields `{ id: string; attributes: { name: string; emails?: { email?: string }[]; phones?: { phone?: string }[]; createdAt: string; updatedAt: string } }`.

Paged (`nextUrl`), read with `for await`.
