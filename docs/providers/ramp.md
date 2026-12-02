# Ramp

Generated from [`src/catalogue/ramp.ts`](../../src/catalogue/ramp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `ramp`, imported from `0-integrations/catalogue/ramp`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.ramp.com/llms-guides/authorization.txt
- Base URL: `https://api.ramp.com/developer/v1`

## Sign-in

### OAuth 2

The person consents at `https://app.ramp.com/v1/authorize`; the code is exchanged at `https://api.ramp.com/developer/v1/token`.

Before consenting, the person reads: “Its vendor permission also lets it change and delete vendors, add contacts to them, propose bank accounts for them and choose the default one they are paid by, archive their bank accounts, block or release payments to them, ask them for payment and tax details, and create, change and delete vendor agreements and their documents.”

- Scopes asked: `business:read`, `bank_accounts:read`, `transactions:read`, `cards:read`, `users:read`, `vendors:read`, `vendors:write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.ramp.com/developer/v1/token`.
- Revoke: RFC 7009 at `https://api.ramp.com/developer/v1/token/revoke`, the refresh and access token.

```ts
import { ramp } from '0-integrations/catalogue/ramp';

// In integrations({ ... }):
entries: [ramp],
oauth: { ramp: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/ramp; the person starts with a form posted to https://app.example.com/api/integrations/connect/ramp.
const api = await app.open(ramp, connectionId, owner);
const answer = await api?.accounts.list();
```

### Token

What the person enters is posted to `https://api.ramp.com/developer/v1/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | For your own Ramp business: an app for other Ramp businesses connects with the OAuth 2 sign-in. Make an app under Company, Developer as an admin, add the Client Credentials grant type and allow the scopes business:read, bank_accounts:read, transactions:read, cards:read, users:read, vendors:read and vendors:write. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { ramp } from '0-integrations/catalogue/ramp';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(ramp, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/ramp.
const api = await app.open(ramp, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /bank-accounts` · [docs](https://docs.ramp.com/developer-api/v1/api/bank-accounts#get-developer-v1-bank-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `connection_provider` | query | a string, one of `finicity`, `manual`, `plaid`, `ramp_brokerage`, `ramp_wallet`, `teller` | no |  |
| `page_size` | query | an integer | no | 20 by default, from 2 to 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `account_name?` (a string), `account_number_last_four?` (a string), `account_subtype?` (a string), `connection_provider?` (a string), `financial_institution_name?` (a string), `has_ach_details?` (a boolean)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `accounts.get`

`GET /bank-accounts/{bank_account_id}` · [docs](https://docs.ramp.com/developer-api/v1/api/bank-accounts#get-developer-v1-bank-accounts-bank-account-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bank_account_id` | path | a string | yes |  |

Returns an object with `id` (a string), `account_name?` (a string), `account_number_last_four?` (a string), `account_subtype?` (a string), `connection_provider?` (a string), `financial_institution_name?` (a string), `has_ach_details?` (a boolean), or null when it is not found.

### `transactions.list`

`GET /transactions` · [docs](https://docs.ramp.com/developer-api/v1/api/transactions#get-developer-v1-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | a string | no |  |
| `card_id` | query | a string | no |  |
| `state` | query | a string, one of `ALL`, `CLEARED`, `COMPLETION`, `DECLINED`, `ERROR`, `PENDING`, `PENDING_INITIATION` | no | Every state but DECLINED when left out; ALL includes DECLINED. |
| `from_date` | query | a string | no | ISO 8601. |
| `to_date` | query | a string | no | ISO 8601. |
| `page_size` | query | an integer | no | 20 by default, from 2 to 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `state?` (a string), `merchant_name?` (a string), `memo?` (a string), `card_id?` (a string), `user_transaction_time?` (a string), `settlement_date?` (a string), `entity_amount?` (an object with `value?` (an integer), `currency?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `transactions.get`

`GET /transactions/{transaction_id}` · [docs](https://docs.ramp.com/developer-api/v1/api/transactions#get-developer-v1-transactions-transaction-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `id` (a string), `state?` (a string), `merchant_name?` (a string), `memo?` (a string), `card_id?` (a string), `user_transaction_time?` (a string), `settlement_date?` (a string), `entity_amount?` (an object with `value?` (an integer), `currency?` (a string)), or null when it is not found.

### `cards.list`

`GET /cards/physical` · [docs](https://docs.ramp.com/developer-api/v1/api/physical-cards#get-developer-v1-cards-physical)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | a string | no | The card owner. |
| `display_name` | query | a string | no |  |
| `page_size` | query | an integer | no | 20 by default, from 2 to 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `display_name?` (a string), `last_four?` (a string), `cardholder_id?` (a string), `cardholder_name?` (a string), `state?` (a string), `is_suspended?` (a boolean), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `users.list`

`GET /users` · [docs](https://docs.ramp.com/developer-api/v1/api/users#get-developer-v1-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `status` | query | a string, one of `USER_ACTIVE`, `USER_DRAFT`, `USER_INACTIVE`, `USER_SUSPENDED` | no | Active and inactive users when left out. |
| `page_size` | query | an integer | no | 20 by default, from 2 to 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `role?` (a string), `status?` (a string), `department_id?` (a string), `manager_id?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `vendors.list`

`GET /vendors` · [docs](https://docs.ramp.com/developer-api/v1/api/vendors#get-developer-v1-vendors)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `is_active` | query | a boolean | no |  |
| `page_size` | query | an integer | no | 20 by default, from 2 to 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `display_name?` (a string), `country?` (a string), `is_active?` (a boolean), `vendor_owner_id?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `vendors.get`

`GET /vendors/{vendor_id}` · [docs](https://docs.ramp.com/developer-api/v1/api/vendors#get-developer-v1-vendors-vendor-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `vendor_id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `display_name?` (a string), `country?` (a string), `is_active?` (a boolean), `vendor_owner_id?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `vendors.create`

`POST /vendors` · [docs](https://docs.ramp.com/developer-api/v1/api/vendors#post-developer-v1-vendors)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `business_vendor_contacts` | body | an object with `email` (a string), `first_name?` (a string), `last_name?` (a string), `phone?` (a string) | yes | The vendor's contact. |
| `country` | body | a string | no | Two letters; US when left out. |
| `state` | body | a string | no | A two-letter US state, such as VA; ignored for non-US vendor countries. |
| `address` | body | an object with `address_line_1` (a string), `address_line_2?` (a string), `city` (a string), `country` (a string), `postal_code` (a string), `state?` (a string) | no | Ramp mails this vendor's check payments to its address on file. The state is required for addresses in US, CA and AU. |

Returns an object with `id` (a string), `name?` (a string), `display_name?` (a string), `country?` (a string), `is_active?` (a boolean), `vendor_owner_id?` (a string), `created_at?` (a string), `updated_at?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-ramp-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/ramp` once `webhooks: { secrets: { ramp: secret } }` holds the secret.
