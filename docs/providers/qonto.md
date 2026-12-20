# Qonto

Generated from [`src/catalogue/qonto.ts`](../../src/catalogue/qonto.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.qonto.com/guides/authentication/oauth-flow.md>
- Import: `import { qonto } from '0-integrations/catalogue/qonto'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://thirdparty.qonto.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.qonto` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://oauth.qonto.com/oauth2/auth`; the code is exchanged at `https://oauth.qonto.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/qonto`.
- Scopes: `offline_access`, `organization.read`, `card.read`.
- Refresh: `https://oauth.qonto.com/oauth2/token`.
- Revoke: `DELETE /v2/oauth2/consents` with the access token.

### Key

Use `signInWith(qonto, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `{login}:{secretKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `login` | Login | the user | For your own Qonto organization: an app for other organizations connects with the OAuth 2 sign-in. Find the login and the secret key in Qonto under Integrations and Partnerships, then API key. The key reads transactions, memberships and SEPA beneficiaries; bank accounts (list and get) and cards need OAuth 2. |
| `secretKey` | Secret key | the user, secret |  |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /v2/bank_accounts` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/business-accounts/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | From 1 to 100. |

Yields `{ id: string; name?: string; status?: string; main?: boolean; iban?: string; currency?: string; balance_cents?: integer; authorized_balance_cents?: integer }`.

Paged (`page`), read with `for await`.

### `api.accounts.get(…)`

`GET /v2/bank_accounts/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/business-accounts/show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ bank_account: { id: string; name?: string; status?: string; main?: boolean; iban?: string; currency?: string; balance_cents?: integer; authorized_balance_cents?: integer } }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /v2/transactions` · [docs](<https://docs.qonto.com/api-reference/business-api/transactions-statements/transactions/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bank_account_id` | query | `string` | no | Wins over `iban` when both are given. |
| `iban` | query | `string` | no |  |
| `side` | query | `string` (`credit`, `debit`) | no |  |
| `settled_at_from` | query | `string` | no | ISO 8601. Only completed transactions are listed. |
| `settled_at_to` | query | `string` | no | ISO 8601. |
| `updated_at_from` | query | `string` | no | ISO 8601. |
| `updated_at_to` | query | `string` | no | ISO 8601. |
| `sort_by` | query | `string` | no | property:order, as settled\_at:desc (the default). |
| `per_page` | query | `integer` | no | 100 by default, from 1 to 100; page times per\_page stays within 10,000. |

Require at least one set: `bank_account_id`; or `iban`.

Yields `{ id: string; label?: string; amount_cents?: integer; side?: string; operation_type?: string; status?: string; settled_at?: string; bank_account_id?: string }`.

Paged (`page`), read with `for await`.

### `api.transactions.get(…)`

`GET /v2/transactions/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/transactions-statements/transactions/retrieve-a-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ transaction: { id: string; label?: string; amount_cents?: integer; side?: string; operation_type?: string; status?: string; settled_at?: string; bank_account_id?: string } }` (or `null` on 404).

### `api.cards.list(…)`

`GET /v2/cards` · [docs](<https://docs.qonto.com/api-reference/business-api/cards/list-cards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | Searches holder names, nickname, last digits and status. |
| `sort_by` | query | `string` | no | property:order, as status:asc (the default). |
| `per_page` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ id: string; nickname?: string; status?: string; last_digits?: string; card_level?: string; holder_id?: string; bank_account_id?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.users.list(…)`

`GET /v2/memberships` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/memberships/list-memberships>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `per_page` | query | `string` | no |

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; role?: string; status?: string; team_id?: string }`.

Paged (`page`), read with `for await`.

### `api.vendors.list(…)`

`GET /v2/sepa/beneficiaries` · [docs](<https://docs.qonto.com/api-reference/business-api/transfers/sepa-beneficiaries/index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `trusted` | query | `boolean` | no |  |
| `sort_by` | query | `string` (`updated_at:desc`, `updated_at:asc`) | no |  |
| `per_page` | query | `integer` | no | 25 by default. |

Yields `{ id: string; name?: string; iban?: string; bic?: string; email?: string; status?: string; trusted?: boolean; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.vendors.get(…)`

`GET /v2/sepa/beneficiaries/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/transfers/sepa-beneficiaries/show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ beneficiary: { id: string; name?: string; iban?: string; bic?: string; email?: string; status?: string; trusted?: boolean; updated_at?: string } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-qonto-signature`, any `v1` piece.
Timestamp in `t` piece (signed, age unchecked).

Webhook endpoint: `<baseUrl>/webhooks/qonto`.
