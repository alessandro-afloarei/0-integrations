# Brex

Generated from [`src/catalogue/brex.ts`](../../src/catalogue/brex.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.brex.com/guides/partner_authentication>
- Import: `import { brex } from '0-integrations/catalogue/brex'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.brex.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.brex` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts-api.brex.com/oauth2/default/v1/authorize`; the code is exchanged at `https://accounts-api.brex.com/oauth2/default/v1/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Its vendor permission also lets it change vendors' details and payment accounts, and delete vendors.”

- Redirect URI: `<baseUrl>/callback/brex`.
- Scopes: `offline_access`, `companies.readonly`, `accounts.cash.readonly`, `transactions.cash.readonly`, `cards.readonly`, `users.readonly`, `vendors.readonly`, `vendors`.
- Refresh: `https://accounts-api.brex.com/oauth2/default/v1/token`.
- Revoke: RFC 7009 at `https://accounts-api.brex.com/oauth2/default/v1/revoke`, sending refresh token.

### Key

Use `signInWith(brex, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `userToken` | User token | the user, secret | For your own Brex account: an app for other Brex accounts connects with the OAuth 2 sign-in. Create it in the Brex dashboard under Developer, Settings as an account admin (most Brex APIs accept only an account admin), with the scopes companies.readonly, accounts.cash.readonly, transactions.cash.readonly, cards.readonly, users.readonly, vendors.readonly and vendors. The cash accounts need Brex Cash on the account. A token unused for 90 days expires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /v2/accounts/cash` · [docs](<https://developer.brex.com/openapi/transactions_api/accounts/listaccounts>)

Returns `{ items: { id: string; name?: string; status?: string; primary?: boolean; current_balance?: { amount?: integer; currency?: string }; available_balance?: { amount?: integer; currency?: string } }[] }`.

### `api.accounts.get(…)`

`GET /v2/accounts/cash/{id}` · [docs](<https://developer.brex.com/openapi/transactions_api/accounts/getaccount>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; status?: string; primary?: boolean; current_balance?: { amount?: integer; currency?: string }; available_balance?: { amount?: integer; currency?: string } }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /v2/transactions/cash/{id}` · [docs](<https://developer.brex.com/openapi/transactions_api/transactions/listcashtransactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `posted_at_start` | query | `string` | no | RFC 3339; only transactions posted from then. |
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; description?: string; amount?: { amount?: integer; currency?: string }; initiated_at_date?: string; posted_at_date?: string; type?: string; transfer_id?: string }`.

Paged (`cursor`), read with `for await`.

### `api.cards.list(…)`

`GET /v2/cards` · [docs](<https://developer.brex.com/openapi/team_api/cards/listcardsbyuserid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | `string` | no | The cards of this user. |
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; card_name?: string; last_four?: string; status?: string; card_type?: string; limit_type?: string; owner?: unknown; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /v2/users` · [docs](<https://developer.brex.com/openapi/team_api/users/listusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `name` | query | `string` | no | A fuzzy match on first name, last name and email. |
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; status?: string; manager_id?: string; department_id?: string; role_name?: string }`.

Paged (`cursor`), read with `for await`.

### `api.vendors.list(…)`

`GET /v1/vendors` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/listvendors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no | Matches the vendor name. |
| `limit` | query | `integer` | no | 100 by default, at most 1000. |

Yields `{ id: string; company_name?: string; email?: string; phone?: string }`.

Paged (`cursor`), read with `for await`.

### `api.vendors.get(…)`

`GET /v1/vendors/{id}` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/getvendorbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; company_name?: string; email?: string; phone?: string }` (or `null` on 404).

### `api.vendors.create(…)`

`POST /v1/vendors` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/createvendor>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idempotency-key` | header | `string` | yes | A random key you keep: a repeat with the same key is ignored as a duplicate. |
| `company_name` | body | `string` | yes | Unique among the account's vendors. |
| `email` | body | `string` | no |  |
| `phone` | body | `string` | no |  |

Returns `{ id: string; company_name?: string; email?: string; phone?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency-key`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/brex`.
