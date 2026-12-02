# Qonto

Generated from [`src/catalogue/qonto.ts`](../../src/catalogue/qonto.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.qonto.com/guides/authentication/oauth-flow.md>
- Id: `qonto`, imported from `0-integrations/catalogue/qonto`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://thirdparty.qonto.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.qonto` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://oauth.qonto.com/oauth2/auth`; the code is exchanged at `https://oauth.qonto.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/qonto`.
- Scopes asked: `offline_access`, `organization.read`, `card.read`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.qonto.com/oauth2/token`.
- Revoke: a call carrying the access token, `DELETE /v2/oauth2/consents`.

### Key

Offered in place of the first sign-in by `signInWith(qonto, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header as `{login}:{secretKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `login` | Login | the person |  |  | For your own Qonto organization: an app for other organizations connects with the OAuth 2 sign-in. Find the login and the secret key in Qonto under Integrations and Partnerships, then API key. The key reads transactions, memberships and SEPA beneficiaries; bank accounts (list and get) and cards need OAuth 2. |
| `secretKey` | Secret key | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /v2/bank_accounts` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/business-accounts/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | From 1 to 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string), `main?` (a boolean), `iban?` (a string), `currency?` (a string), `balance_cents?` (an integer), `authorized_balance_cents?` (an integer).

Paged (`page`), read with `for await`.

### `api.accounts.get(…)`

`GET /v2/bank_accounts/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/business-accounts/show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `bank_account` (an object with `id` (a string), `name?` (a string), `status?` (a string), `main?` (a boolean), `iban?` (a string), `currency?` (a string), `balance_cents?` (an integer), `authorized_balance_cents?` (an integer)), or `null` when it is not found.

### `api.transactions.list(…)`

`GET /v2/transactions` · [docs](<https://docs.qonto.com/api-reference/business-api/transactions-statements/transactions/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bank_account_id` | query | a string | no | Wins over `iban` when both are given. |
| `iban` | query | a string | no |  |
| `side` | query | a string, one of `credit`, `debit` | no |  |
| `settled_at_from` | query | a string | no | ISO 8601. Only completed transactions are listed. |
| `settled_at_to` | query | a string | no | ISO 8601. |
| `updated_at_from` | query | a string | no | ISO 8601. |
| `updated_at_to` | query | a string | no | ISO 8601. |
| `sort_by` | query | a string | no | property:order, as settled\_at:desc (the default). |
| `per_page` | query | an integer | no | 100 by default, from 1 to 100; page times per\_page stays within 10,000. |

Give every argument of at least one set: `bank_account_id`; or `iban`.

Yields each record: an object with `id` (a string), `label?` (a string), `amount_cents?` (an integer), `side?` (a string), `operation_type?` (a string), `status?` (a string), `settled_at?` (a string), `bank_account_id?` (a string).

Paged (`page`), read with `for await`.

### `api.transactions.get(…)`

`GET /v2/transactions/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/transactions-statements/transactions/retrieve-a-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `transaction` (an object with `id` (a string), `label?` (a string), `amount_cents?` (an integer), `side?` (a string), `operation_type?` (a string), `status?` (a string), `settled_at?` (a string), `bank_account_id?` (a string)), or `null` when it is not found.

### `api.cards.list(…)`

`GET /v2/cards` · [docs](<https://docs.qonto.com/api-reference/business-api/cards/list-cards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Searches holder names, nickname, last digits and status. |
| `sort_by` | query | a string | no | property:order, as status:asc (the default). |
| `per_page` | query | an integer | no | 100 by default, at most 100. |

Yields each record: an object with `id` (a string), `nickname?` (a string), `status?` (a string), `last_digits?` (a string), `card_level?` (a string), `holder_id?` (a string), `bank_account_id?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.users.list(…)`

`GET /v2/memberships` · [docs](<https://docs.qonto.com/api-reference/business-api/organization-accounts/memberships/list-memberships>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | a string | no |  |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `role?` (a string), `status?` (a string), `team_id?` (a string).

Paged (`page`), read with `for await`.

### `api.vendors.list(…)`

`GET /v2/sepa/beneficiaries` · [docs](<https://docs.qonto.com/api-reference/business-api/transfers/sepa-beneficiaries/index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `trusted` | query | a boolean | no |  |
| `sort_by` | query | a string, one of `updated_at:desc`, `updated_at:asc` | no |  |
| `per_page` | query | an integer | no | 25 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `iban?` (a string), `bic?` (a string), `email?` (a string), `status?` (a string), `trusted?` (a boolean), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.vendors.get(…)`

`GET /v2/sepa/beneficiaries/{id}` · [docs](<https://docs.qonto.com/api-reference/business-api/transfers/sepa-beneficiaries/show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `beneficiary` (an object with `id` (a string), `name?` (a string), `iban?` (a string), `bic?` (a string), `email?` (a string), `status?` (a string), `trusted?` (a boolean), `updated_at?` (a string)), or `null` when it is not found.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-qonto-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is signed, its age not compared.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/qonto`.
