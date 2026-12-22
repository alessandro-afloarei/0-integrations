# Spendesk

Generated from [`src/catalogue/spendesk.ts`](../../src/catalogue/spendesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.spendesk.com/reference/how-to-authenticate>
- Import: `import { spendesk } from '0-integrations/catalogue/spendesk'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.spendesk.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.spendesk` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://public-api.spendesk.com/v1/oauth2/authorize`; the code is exchanged at `https://public-api.spendesk.com/v1/oauth2/token/create`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/spendesk`.
- Scopes: `wallet-summary:read`, `user:read`, `supplier:read`.
- Refresh: `https://public-api.spendesk.com/v1/oauth2/token/create`.
- Revoke: none declared.

### Token

Use `signInWith(spendesk, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://public-api.spendesk.com/v1/auth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user |  |
| `clientSecret` | Client secret | the user, secret | For your own company: an API key from Settings, Integrations, Manage API access (an Account Owner or Admin), with the wallet-summary:read, user:read and supplier:read scopes. An integration used by many Spendesk customers is an OAuth 2 app instead. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /v1/users` · [docs](<https://developer.spendesk.com/reference/v1-get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | Records per page: 30 by default, at most 30. |
| `status` | query | `string` (`active`, `archived`, `pending`) | no |  |

Yields `{ id: string; companyId: string; firstName: string; lastName: string; email: string; status: string }`.

Paged (`page`), read with `for await`.

### `api.suppliers.list(…)`

`GET /v1/suppliers` · [docs](<https://developer.spendesk.com/reference/v1-get-suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | Records per page: 30 by default, at most 30. |
| `search` | query | `string` | no | Free-text supplier search, for example by name. |

Yields `{ id: string; name: string; legalName?: string; registrationNo?: string; vatNo?: string; isArchived: boolean; createdAt: string; updatedAt: string }`.

Paged (`page`), read with `for await`.

### `api.suppliers.get(…)`

`GET /v1/suppliers/{id}` · [docs](<https://developer.spendesk.com/reference/v1-get-supplier-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name: string; legalName?: string; registrationNo?: string; vatNo?: string; isArchived: boolean; createdAt: string; updatedAt: string }` (or `null` on 404).
