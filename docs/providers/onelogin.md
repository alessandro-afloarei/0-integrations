# OneLogin

Generated from [`src/catalogue/onelogin.ts`](../../src/catalogue/onelogin.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.onelogin.com/api-docs/2/oauth20-tokens/generate-tokens-2>
- Import: `import { onelogin } from '0-integrations/catalogue/onelogin'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.onelogin.com/api/2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{subdomain}.onelogin.com/auth/oauth2/v2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | OneLogin subdomain | the user | The first part of your OneLogin address, before .onelogin.com. |
| `clientId` | Client ID | the user | An API credential pair's client ID, made by an account owner or administrator under Developers \> API Credentials. |
| `clientSecret` | Client secret | the user, secret | The pair's client secret. Give the pair the Read All scope: the groups list asks for it (Read Users reads users only). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.onelogin.com/api-docs/2/users/list-users>)

Yields `{ id: integer; email?: string; username?: string; firstname?: string; lastname?: string; status?: integer; group_id?: integer; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{id}` · [docs](<https://developers.onelogin.com/api-docs/2/users/get-user>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; email?: string; username?: string; firstname?: string; lastname?: string; status?: integer; group_id?: integer; updated_at?: string }` (or `null` on 404).

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developers.onelogin.com/api-docs/2/groups/list-groups>)

Yields `{ id: integer; name?: string; policy_id?: integer; total_users?: integer }`.

Paged (`linkHeader`), read with `for await`.
