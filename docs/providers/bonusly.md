# Bonusly

Generated from [`src/catalogue/bonusly.ts`](../../src/catalogue/bonusly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.bonus.ly/docs/authentication.md>
- Import: `import { bonusly } from '0-integrations/catalogue/bonusly'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://bonus.ly/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | A Global or Tech admin creates it under Company, Integrations, API \& Tokens, with user:read and read access to recognitions; it expires within 365 days. The API needs a paid plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /v1/users` · [docs](<https://docs.bonus.ly/reference/list_users.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Users whose email contains it. |
| `include_archived` | query | `boolean` | no | Deactivated users too. |
| `limit` | query | `integer` | no | 1 to 100, 100 by default. |

Yields `{ id: string; full_name: string; display_name: string; email: string; user_mode: string; status: string; last_active_at?: string; created_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.users.get(…)`

`GET /v1/users/{id}` · [docs](<https://docs.bonus.ly/reference/get_user.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ result: { id: string; full_name: string; display_name: string; email: string; user_mode: string; status: string; last_active_at?: string; created_at?: string } }` (or `null` on 404).

### `api.bonuses.list(…)`

`GET /v1/bonuses` · [docs](<https://docs.bonus.ly/reference/list_bonuses.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_time` | query | `string` | no | ISO 8601, inclusive. |
| `end_time` | query | `string` | no | ISO 8601, inclusive. |
| `giver_email` | query | `string` | no |  |
| `receiver_email` | query | `string` | no |  |
| `hashtag` | query | `string` | no |  |
| `limit` | query | `integer` | no | 1 to 100, 20 by default. |

Yields `{ id: string; parent_bonus_id?: string; created_at?: string; hashtag?: string; giver: { id: string }; receivers: { id: string }[] }`.

Paged (`offset`), read with `for await`.
