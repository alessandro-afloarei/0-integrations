# SumUp

Generated from [`src/catalogue/sumup.ts`](../../src/catalogue/sumup.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sumup`, imported from `0-integrations/catalogue/sumup`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.sumup.com/tools/authorization/oauth/
- Base URL: `https://api.sumup.com`

## Sign-in

### OAuth 2

The person consents at `https://api.sumup.com/authorize`; the code is exchanged at `https://api.sumup.com/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Secret API key | the person, secret |  |  | For your own SumUp account: a secret API key from me.sumup.com (Settings, then For Developers, Toolkit, API Keys), not the public key. It acts for the merchant account that created it with the full set of permissions: besides reading transactions, it creates and processes checkouts (takes payments), refunds transactions, creates and manages customers and their saved cards, and manages readers, members, roles, the profile and payout settings. An app for other merchants connects with OAuth 2. |

Before consenting, the person reads: “The grant only reads: the merchant's transactions and transaction history (with each card's network and last 4 digits, an ELV card account's IBAN, and where a card reader took the payment), and the user's profile details and memberships.”

- Scopes asked: `transactions.history`, `user.profile_readonly`.
- Refresh: a grant with a refresh token is refreshed at `https://api.sumup.com/token`.
- Revoke: none declared.

```ts
import { sumup } from '0-integrations/catalogue/sumup';

// In integrations({ ... }):
entries: [sumup],
oauth: { sumup: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/sumup; the person starts with a form posted to https://app.example.com/api/integrations/connect/sumup.
const api = await app.open(sumup, connectionId, owner);
const answer = await api?.memberships.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Secret API key | the person, secret |  |  | For your own SumUp account: a secret API key from me.sumup.com (Settings, then For Developers, Toolkit, API Keys), not the public key. It acts for the merchant account that created it with the full set of permissions: besides reading transactions, it creates and processes checkouts (takes payments), refunds transactions, creates and manages customers and their saved cards, and manages readers, members, roles, the profile and payout settings. An app for other merchants connects with OAuth 2. |

```ts
import { sumup } from '0-integrations/catalogue/sumup';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(sumup, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/sumup.
const api = await app.open(sumup, connectionId, owner);
const answer = await api?.memberships.list();
```

## Operations

A key ending in `?` may be missing or null.

### `memberships.list`

`GET /v0.1/memberships` · [docs](https://developer.sumup.com/api/memberships/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 25, 10 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `type?` (a string), `status?` (a string), `resource?` (an object with `id?` (a string), `type?` (a string), `name?` (a string))), `total_count` (an integer).

Paged (`offset`): a walk reads the records at `items`.

### `transactions.list`

`GET /v2.1/merchants/{merchant_code}/transactions/history` · [docs](https://developer.sumup.com/api/transactions/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `merchant_code` | path | a string | yes | The merchant's code: a memberships.list resource.id whose type is merchant. |
| `limit` | query | an integer | no | 10 by default. |
| `order` | query | a string, one of `ascending`, `descending` | no | ascending by default. |
| `oldest_time` | query | a string | no | ISO 8601: transactions created at or after it. |
| `newest_time` | query | a string | no | ISO 8601: transactions created before it. |

Returns an object with `items?` (a list, each an object with `id` (a string), `transaction_code?` (a string), `amount?` (a number), `currency?` (a string), `timestamp?` (a string), `status?` (a string), `payment_type?` (a string), `refunded_amount?` (a number)).

### `transactions.get`

`GET /v2.1/merchants/{merchant_code}/transactions` · [docs](https://developer.sumup.com/api/transactions/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `merchant_code` | path | a string | yes | The merchant's code: a memberships.list resource.id whose type is merchant. |
| `id` | query | a string | no |  |
| `transaction_code` | query | a string | no |  |
| `foreign_transaction_id` | query | a string | no |  |
| `client_transaction_id` | query | a string | no |  |

Give every argument of at least one set: `id`; or `transaction_code`; or `foreign_transaction_id`; or `client_transaction_id`.

Returns an object with `id` (a string), `transaction_code?` (a string), `amount?` (a number), `currency?` (a string), `timestamp?` (a string), `status?` (a string), `payment_type?` (a string), `refunded_amount?` (a number), or null when it is not found.
