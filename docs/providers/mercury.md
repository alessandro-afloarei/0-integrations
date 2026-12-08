# Mercury

Generated from [`src/catalogue/mercury.ts`](../../src/catalogue/mercury.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.mercury.com/docs/getting-started>
- Id: `mercury`, imported from `0-integrations/catalogue/mercury`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercury.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own Mercury account: an app that connects other Mercury customers uses Mercury's OAuth2 sign-in, which needs Mercury's prior approval and which this connection does not offer. In Mercury, under Settings, then Tokens, create a Read Only token and paste it whole, with its secret-token: prefix. A Read Only token fetches all the account's data, its account and routing numbers, its EIN and its recipients' bank details included, and needs no IP allowlist; no Mercury page says whether it is kept from the Vault, which reveals an agent card's full number, expiration date and CVC. A Custom token limited to the reads your app makes is narrower, but no Mercury page names its scopes. A Read and Write token also sends money without admin approval and manages recipients, which this entry never does. A token unused for 45 days is deleted, and one with more permissions than it uses in 45 days is downgraded. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://docs.mercury.com/reference/getaccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | a string | no | The id of the account to start after (exclusive). |
| `order` | query | a string, one of `asc`, `desc` | no | 'asc' by default. |

Returns an object with `accounts` (a list, each an object with `id` (a string), `name` (a string), `status` (a string), `type` (a string), `kind` (a string), `availableBalance` (a number), `currentBalance` (a number), `nickname?` (a string)), `page` (an object with `nextPage?` (a string), `previousPage?` (a string)).

### `api.accounts.get(…)`

`GET /account/{accountId}` · [docs](<https://docs.mercury.com/reference/getaccount>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `status` (a string), `type` (a string), `kind` (a string), `availableBalance` (a number), `currentBalance` (a number), `nickname?` (a string), or `null` when it is not found.

### `api.transactions.list(…)`

`GET /account/{accountId}/transactions` · [docs](<https://docs.mercury.com/reference/listaccounttransactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | path | a string | yes |  |
| `start` | query | a string | no | YYYY-MM-DD or ISO 8601; 30 days before today by default. |
| `end` | query | a string | no | YYYY-MM-DD or ISO 8601; today by default. |
| `status` | query | a string, one of `pending`, `sent`, `cancelled`, `failed`, `reversed`, `blocked` | no |  |
| `search` | query | a string | no | Matches the description, note, recipient memo or counterparty name. |
| `limit` | query | an integer | no | From 1 to 1000; 1000 by default. |
| `order` | query | a string, one of `asc`, `desc` | no | 'desc' by default. |

Yields each record: an object with `id` (a string), `accountId` (a string), `amount` (a number), `status` (a string), `kind` (a string), `counterpartyName` (a string), `createdAt` (a string), `postedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.transactions.get(…)`

`GET /transaction/{transactionId}` · [docs](<https://docs.mercury.com/reference/gettransactionbyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transactionId` | path | a string | yes |  |

Returns an object with `id` (a string), `accountId` (a string), `amount` (a number), `status` (a string), `kind` (a string), `counterpartyName` (a string), `createdAt` (a string), `postedAt?` (a string), or `null` when it is not found.

### `api.cards.list(…)`

`GET /cards` · [docs](<https://docs.mercury.com/reference/listcards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | query | a string | no | The cardholder's user id. |
| `limit` | query | an integer | no | From 1 to 1000; 500 by default. |
| `start_after` | query | a string | no | The id of the card to start after (exclusive). |
| `order` | query | a string, one of `asc`, `desc` | no | 'asc' by default. |

Returns an object with `cards` (a list, each an object with `id` (a string), `accountId` (a string), `userId` (a string), `lastFour` (a string), `status` (a string), `type` (a string), `kind` (a string), `nickname?` (a string)), `page` (an object with `nextPage?` (a string), `previousPage?` (a string)).

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.mercury.com/reference/getusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | a string | no | The id of the user to start after (exclusive). |
| `order` | query | a string, one of `asc`, `desc` | no | 'asc' by default. |

Returns an object with `users` (a list, each an object with `userId` (a string), `firstName` (a string), `lastName` (a string), `email` (a string), `organizationRole` (a string)), `page` (an object with `nextPage?` (a string), `previousPage?` (a string)).

### `api.vendors.list(…)`

`GET /recipients` · [docs](<https://docs.mercury.com/reference/getrecipients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | a string | no | The id of the recipient to start after (exclusive). |
| `order` | query | a string, one of `asc`, `desc` | no | 'asc' by default. |

Returns an object with `recipients` (a list, each an object with `id` (a string), `name` (a string), `status` (a string), `emails` (a list, each a string), `defaultPaymentMethod` (a string), `nickname?` (a string), `dateLastPaid?` (a string), `isBusiness?` (a boolean)), `page` (an object with `nextPage?` (a string), `previousPage?` (a string)).

### `api.vendors.get(…)`

`GET /recipient/{recipientId}` · [docs](<https://docs.mercury.com/reference/getrecipient>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recipientId` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `status` (a string), `emails` (a list, each a string), `defaultPaymentMethod` (a string), `nickname?` (a string), `dateLastPaid?` (a string), `isBusiness?` (a boolean), or `null` when it is not found.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `mercury-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/mercury`.
