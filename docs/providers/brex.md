# Brex

Generated from [`src/catalogue/brex.ts`](../../src/catalogue/brex.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.brex.com/guides/partner_authentication>
- Id: `brex`, imported from `0-integrations/catalogue/brex`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.brex.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.brex` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts-api.brex.com/oauth2/default/v1/authorize`; the code is exchanged at `https://accounts-api.brex.com/oauth2/default/v1/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Its vendor permission also lets it change vendors' details and payment accounts, and delete vendors.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/brex`.
- Scopes asked: `offline_access`, `companies.readonly`, `accounts.cash.readonly`, `transactions.cash.readonly`, `cards.readonly`, `users.readonly`, `vendors.readonly`, `vendors`.
- Refresh: a grant with a refresh token is refreshed at `https://accounts-api.brex.com/oauth2/default/v1/token`.
- Revoke: RFC 7009 at `https://accounts-api.brex.com/oauth2/default/v1/revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(brex, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `userToken` | User token | the person, secret |  |  | For your own Brex account: an app for other Brex accounts connects with the OAuth 2 sign-in. Create it in the Brex dashboard under Developer, Settings as an account admin (most Brex APIs accept only an account admin), with the scopes companies.readonly, accounts.cash.readonly, transactions.cash.readonly, cards.readonly, users.readonly, vendors.readonly and vendors. The cash accounts need Brex Cash on the account. A token unused for 90 days expires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /v2/accounts/cash` · [docs](<https://developer.brex.com/openapi/transactions_api/accounts/listaccounts>)

Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `primary?` (a boolean), `current_balance?` (an object with `amount?` (an integer), `currency?` (a string)), `available_balance?` (an object with `amount?` (an integer), `currency?` (a string))).

### `api.accounts.get(…)`

`GET /v2/accounts/cash/{id}` · [docs](<https://developer.brex.com/openapi/transactions_api/accounts/getaccount>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (a string), `primary?` (a boolean), `current_balance?` (an object with `amount?` (an integer), `currency?` (a string)), `available_balance?` (an object with `amount?` (an integer), `currency?` (a string)), or `null` when it is not found.

### `api.transactions.list(…)`

`GET /v2/transactions/cash/{id}` · [docs](<https://developer.brex.com/openapi/transactions_api/transactions/listcashtransactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `posted_at_start` | query | a string | no | RFC 3339; only transactions posted from then. |
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Yields each record: an object with `id` (a string), `description?` (a string), `amount?` (an object with `amount?` (an integer), `currency?` (a string)), `initiated_at_date?` (a string), `posted_at_date?` (a string), `type?` (a string), `transfer_id?` (a string).

Paged (`cursor`), read with `for await`.

### `api.cards.list(…)`

`GET /v2/cards` · [docs](<https://developer.brex.com/openapi/team_api/cards/listcardsbyuserid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | query | a string | no | The cards of this user. |
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Yields each record: an object with `id` (a string), `card_name?` (a string), `last_four?` (a string), `status?` (a string), `card_type?` (a string), `limit_type?` (a string), `owner?` (any JSON value), `created_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /v2/users` · [docs](<https://developer.brex.com/openapi/team_api/users/listusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `name` | query | a string | no | A fuzzy match on first name, last name and email. |
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `status?` (a string), `manager_id?` (a string), `department_id?` (a string), `role_name?` (a string).

Paged (`cursor`), read with `for await`.

### `api.vendors.list(…)`

`GET /v1/vendors` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/listvendors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no | Matches the vendor name. |
| `limit` | query | an integer | no | 100 by default, at most 1000. |

Yields each record: an object with `id` (a string), `company_name?` (a string), `email?` (a string), `phone?` (a string).

Paged (`cursor`), read with `for await`.

### `api.vendors.get(…)`

`GET /v1/vendors/{id}` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/getvendorbyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `company_name?` (a string), `email?` (a string), `phone?` (a string), or `null` when it is not found.

### `api.vendors.create(…)`

`POST /v1/vendors` · [docs](<https://developer.brex.com/openapi/payments_api/vendors/createvendor>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idempotency-key` | header | a string | yes | A random key you keep: a repeat with the same key is ignored as a duplicate. |
| `company_name` | body | a string | yes | Unique among the account's vendors. |
| `email` | body | a string | no |  |
| `phone` | body | a string | no |  |

Returns an object with `id` (a string), `company_name?` (a string), `email?` (a string), `phone?` (a string).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/brex`.
