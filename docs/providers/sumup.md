# SumUp

Generated from [`src/catalogue/sumup.ts`](../../src/catalogue/sumup.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.sumup.com/tools/authorization/oauth/>
- Import: `import { sumup } from '0-integrations/catalogue/sumup'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.sumup.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.sumup` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.sumup.com/authorize`; the code is exchanged at `https://api.sumup.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “The grant only reads: the merchant's transactions and transaction history (with each card's network and last 4 digits, an ELV card account's IBAN, and where a card reader took the payment), and the user's profile details and memberships.”

- Redirect URI: `<baseUrl>/callback/sumup`.
- Scopes: `transactions.history`, `user.profile_readonly`.
- Refresh: `https://api.sumup.com/token`.
- Revoke: none declared.

### Key

Use `signInWith(sumup, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Secret API key | the user, secret | For your own SumUp account: a secret API key from me.sumup.com (Settings, then For Developers, Toolkit, API Keys), not the public key. It acts for the merchant account that created it with the full set of permissions: besides reading transactions, it creates and processes checkouts (takes payments), refunds transactions, creates and manages customers and their saved cards, and manages readers, members, roles, the profile and payout settings. An app for other merchants connects with OAuth 2. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.memberships.list(…)`

`GET /v0.1/memberships` · [docs](<https://developer.sumup.com/api/memberships/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 25, 10 by default. |

Yields `{ id: string; type?: string; status?: string; resource?: { id?: string; type?: string; name?: string } }`.

Paged (`offset`), read with `for await`.

### `api.transactions.list(…)`

`GET /v2.1/merchants/{merchant_code}/transactions/history` · [docs](<https://developer.sumup.com/api/transactions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `merchant_code` | path | `string` | yes | The merchant's code: a memberships.list resource.id whose type is merchant. |
| `limit` | query | `integer` | no | 10 by default. |
| `order` | query | `string` (`ascending`, `descending`) | no | ascending by default. |
| `oldest_time` | query | `string` | no | ISO 8601: transactions created at or after it. |
| `newest_time` | query | `string` | no | ISO 8601: transactions created before it. |

Returns `{ items?: { id: string; transaction_code?: string; amount?: number; currency?: string; timestamp?: string; status?: string; payment_type?: string; refunded_amount?: number }[] }`.

### `api.transactions.get(…)`

`GET /v2.1/merchants/{merchant_code}/transactions` · [docs](<https://developer.sumup.com/api/transactions/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `merchant_code` | path | `string` | yes | The merchant's code: a memberships.list resource.id whose type is merchant. |
| `id` | query | `string` | no |  |
| `transaction_code` | query | `string` | no |  |
| `foreign_transaction_id` | query | `string` | no |  |
| `client_transaction_id` | query | `string` | no |  |

Require at least one set: `id`; or `transaction_code`; or `foreign_transaction_id`; or `client_transaction_id`.

Returns `{ id: string; transaction_code?: string; amount?: number; currency?: string; timestamp?: string; status?: string; payment_type?: string; refunded_amount?: number }` (or `null` on 404).
