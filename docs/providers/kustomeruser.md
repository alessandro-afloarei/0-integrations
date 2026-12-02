# Kustomer (user)

Generated from [`src/catalogue/kustomeruser.ts`](../../src/catalogue/kustomeruser.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `kustomeruser`, imported from `0-integrations/catalogue/kustomeruser`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.kustomer.com/docs/get-started/oauth
- Base URL: `https://{org}.api.kustomerapp.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://{org}.kustomerapp.com/oauth/authorize`; the code is exchanged at `https://{org}.api.kustomerapp.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `org` | Kustomer org | the person |  |  | The subdomain you sign in at: acme in acme.kustomerapp.com. |

Before consenting, the person reads: “An admin of your Kustomer org first installs the app there (Settings › Apps › App Directory). It then acts as you: what it does appears under your name, and never goes beyond what you may do yourself. Its scopes, Kustomer's customer, conversation and message roles with no action, cover every action on those records: reading, creating, updating and deleting customers, conversations and messages, not only the reads this connection makes. It stays connected with a refresh token.”

- Scopes asked: `org.permission.conversation`, `org.permission.message`, `org.permission.customer`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://{org}.api.kustomerapp.com/oauth/token`.
- Revoke: none declared.

```ts
import { kustomeruser } from '0-integrations/catalogue/kustomeruser';

// In integrations({ ... }):
entries: [kustomeruser],
oauth: { kustomeruser: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/kustomeruser; the person starts with a form posted to https://app.example.com/api/integrations/connect/kustomeruser.
const api = await app.open(kustomeruser, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://developer.kustomer.com/api/core-resources/get-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `conversations.get`

`GET /conversations/{id}` · [docs](https://developer.kustomer.com/api/core-resources/get-conversation-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))), or null when it is not found.

### `messages.list`

`GET /conversations/{id}/messages` · [docs](https://developer.kustomer.com/api/core-resources/get-messages-by-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `channel` (a string), `direction` (a string), `preview` (a string), `status?` (a string), `sentAt` (a string), `createdAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `customers.list`

`GET /customers` · [docs](https://developer.kustomer.com/api/core-resources/get-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `name` (a string), `emails?` (a list, each an object with `email?` (a string)), `phones?` (a list, each an object with `phone?` (a string)), `createdAt` (a string), `updatedAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.
