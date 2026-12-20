# Ramp

Generated from [`src/catalogue/ramp.ts`](../../src/catalogue/ramp.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.ramp.com/llms-guides/authorization.txt>
- Import: `import { ramp } from '0-integrations/catalogue/ramp'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.ramp.com/developer/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.ramp` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.ramp.com/v1/authorize`; the code is exchanged at `https://api.ramp.com/developer/v1/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Its vendor permission also lets it change and delete vendors, add contacts to them, propose bank accounts for them and choose the default one they are paid by, archive their bank accounts, block or release payments to them, ask them for payment and tax details, and create, change and delete vendor agreements and their documents.”

- Redirect URI: `<baseUrl>/callback/ramp`.
- Scopes: `business:read`, `bank_accounts:read`, `transactions:read`, `cards:read`, `users:read`, `vendors:read`, `vendors:write`.
- Refresh: `https://api.ramp.com/developer/v1/token`.
- Revoke: RFC 7009 at `https://api.ramp.com/developer/v1/token/revoke`, sending refresh token, else access token.

### Token

Use `signInWith(ramp, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://api.ramp.com/developer/v1/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | For your own Ramp business: an app for other Ramp businesses connects with the OAuth 2 sign-in. Make an app under Company, Developer as an admin, add the Client Credentials grant type and allow the scopes business:read, bank\_accounts:read, transactions:read, cards:read, users:read, vendors:read and vendors:write. |
| `clientSecret` | Client secret | the user, secret |  |

- Scopes: `business:read`, `bank_accounts:read`, `transactions:read`, `cards:read`, `users:read`, `vendors:read`, `vendors:write`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /bank-accounts` · [docs](<https://docs.ramp.com/developer-api/v1/api/bank-accounts#get-developer-v1-bank-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `connection_provider` | query | `string` (`finicity`, `manual`, `plaid`, `ramp_brokerage`, `ramp_wallet`, `teller`) | no |  |
| `page_size` | query | `integer` | no | 20 by default, from 2 to 100. |

Yields `{ id: string; account_name?: string; account_number_last_four?: string; account_subtype?: string; connection_provider?: string; financial_institution_name?: string; has_ach_details?: boolean }`.

Paged (`nextUrl`), read with `for await`.

### `api.accounts.get(…)`

`GET /bank-accounts/{bank_account_id}` · [docs](<https://docs.ramp.com/developer-api/v1/api/bank-accounts#get-developer-v1-bank-accounts-bank-account-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `bank_account_id` | path | `string` | yes |

Returns `{ id: string; account_name?: string; account_number_last_four?: string; account_subtype?: string; connection_provider?: string; financial_institution_name?: string; has_ach_details?: boolean }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://docs.ramp.com/developer-api/v1/api/transactions#get-developer-v1-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | `string` | no |  |
| `card_id` | query | `string` | no |  |
| `state` | query | `string` (`ALL`, `CLEARED`, `COMPLETION`, `DECLINED`, `ERROR`, `PENDING`, `PENDING_INITIATION`) | no | Every state but DECLINED when left out; ALL includes DECLINED. |
| `from_date` | query | `string` | no | ISO 8601. |
| `to_date` | query | `string` | no | ISO 8601. |
| `page_size` | query | `integer` | no | 20 by default, from 2 to 100. |

Yields `{ id: string; state?: string; merchant_name?: string; memo?: string; card_id?: string; user_transaction_time?: string; settlement_date?: string; entity_amount?: { value?: integer; currency?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://docs.ramp.com/developer-api/v1/api/transactions#get-developer-v1-transactions-transaction-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `string` | yes |

Returns `{ id: string; state?: string; merchant_name?: string; memo?: string; card_id?: string; user_transaction_time?: string; settlement_date?: string; entity_amount?: { value?: integer; currency?: string } }` (or `null` on 404).

### `api.cards.list(…)`

`GET /cards/physical` · [docs](<https://docs.ramp.com/developer-api/v1/api/physical-cards#get-developer-v1-cards-physical>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | `string` | no | The card owner. |
| `display_name` | query | `string` | no |  |
| `page_size` | query | `integer` | no | 20 by default, from 2 to 100. |

Yields `{ id: string; display_name?: string; last_four?: string; cardholder_id?: string; cardholder_name?: string; state?: string; is_suspended?: boolean; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.ramp.com/developer-api/v1/api/users#get-developer-v1-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `status` | query | `string` (`USER_ACTIVE`, `USER_DRAFT`, `USER_INACTIVE`, `USER_SUSPENDED`) | no | Active and inactive users when left out. |
| `page_size` | query | `integer` | no | 20 by default, from 2 to 100. |

Yields `{ id: string; email?: string; first_name?: string; last_name?: string; role?: string; status?: string; department_id?: string; manager_id?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.vendors.list(…)`

`GET /vendors` · [docs](<https://docs.ramp.com/developer-api/v1/api/vendors#get-developer-v1-vendors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no |  |
| `is_active` | query | `boolean` | no |  |
| `page_size` | query | `integer` | no | 20 by default, from 2 to 100. |

Yields `{ id: string; name?: string; display_name?: string; country?: string; is_active?: boolean; vendor_owner_id?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.vendors.get(…)`

`GET /vendors/{vendor_id}` · [docs](<https://docs.ramp.com/developer-api/v1/api/vendors#get-developer-v1-vendors-vendor-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `vendor_id` | path | `string` | yes |

Returns `{ id: string; name?: string; display_name?: string; country?: string; is_active?: boolean; vendor_owner_id?: string; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.vendors.create(…)`

`POST /vendors` · [docs](<https://docs.ramp.com/developer-api/v1/api/vendors#post-developer-v1-vendors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | no |  |
| `business_vendor_contacts` | body | `{ email: string; first_name?: string; last_name?: string; phone?: string }` | yes | The vendor's contact. |
| `country` | body | `string` | no | Two letters; US when left out. |
| `state` | body | `string` | no | A two-letter US state, such as VA; ignored for non-US vendor countries. |
| `address` | body | `{ address_line_1: string; address_line_2?: string; city: string; country: string; postal_code: string; state?: string }` | no | Ramp mails this vendor's check payments to its address on file. The state is required for addresses in US, CA and AU. |

Returns `{ id: string; name?: string; display_name?: string; country?: string; is_active?: boolean; vendor_owner_id?: string; created_at?: string; updated_at?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-ramp-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/ramp`.
