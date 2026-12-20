# Mercury

Generated from [`src/catalogue/mercury.ts`](../../src/catalogue/mercury.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.mercury.com/docs/getting-started>
- Import: `import { mercury } from '0-integrations/catalogue/mercury'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercury.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own Mercury account: an app that connects other Mercury customers uses Mercury's OAuth2 sign-in, which needs Mercury's prior approval and which this connection does not offer. In Mercury, under Settings, then Tokens, create a Read Only token and paste it whole, with its secret-token: prefix. A Read Only token fetches all the account's data, its account and routing numbers, its EIN and its recipients' bank details included, and needs no IP allowlist; no Mercury page says whether it is kept from the Vault, which reveals an agent card's full number, expiration date and CVC. A Custom token limited to the reads your app makes is narrower, but no Mercury page names its scopes. A Read and Write token also sends money without admin approval and manages recipients, which this entry never does. A token unused for 45 days is deleted, and one with more permissions than it uses in 45 days is downgraded. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://docs.mercury.com/reference/getaccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | `string` | no | The id of the account to start after (exclusive). |
| `order` | query | `string` (`asc`, `desc`) | no | 'asc' by default. |

Returns `{ accounts: { id: string; name: string; status: string; type: string; kind: string; availableBalance: number; currentBalance: number; nickname?: string }[]; page: { nextPage?: string; previousPage?: string } }`.

### `api.accounts.get(…)`

`GET /account/{accountId}` · [docs](<https://docs.mercury.com/reference/getaccount>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `accountId` | path | `string` | yes |

Returns `{ id: string; name: string; status: string; type: string; kind: string; availableBalance: number; currentBalance: number; nickname?: string }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /account/{accountId}/transactions` · [docs](<https://docs.mercury.com/reference/listaccounttransactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | path | `string` | yes |  |
| `start` | query | `string` | no | YYYY-MM-DD or ISO 8601; 30 days before today by default. |
| `end` | query | `string` | no | YYYY-MM-DD or ISO 8601; today by default. |
| `status` | query | `string` (`pending`, `sent`, `cancelled`, `failed`, `reversed`, `blocked`) | no |  |
| `search` | query | `string` | no | Matches the description, note, recipient memo or counterparty name. |
| `limit` | query | `integer` | no | From 1 to 1000; 1000 by default. |
| `order` | query | `string` (`asc`, `desc`) | no | 'desc' by default. |

Yields `{ id: string; accountId: string; amount: number; status: string; kind: string; counterpartyName: string; createdAt: string; postedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.transactions.get(…)`

`GET /transaction/{transactionId}` · [docs](<https://docs.mercury.com/reference/gettransactionbyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transactionId` | path | `string` | yes |

Returns `{ id: string; accountId: string; amount: number; status: string; kind: string; counterpartyName: string; createdAt: string; postedAt?: string }` (or `null` on 404).

### `api.cards.list(…)`

`GET /cards` · [docs](<https://docs.mercury.com/reference/listcards>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | query | `string` | no | The cardholder's user id. |
| `limit` | query | `integer` | no | From 1 to 1000; 500 by default. |
| `start_after` | query | `string` | no | The id of the card to start after (exclusive). |
| `order` | query | `string` (`asc`, `desc`) | no | 'asc' by default. |

Returns `{ cards: { id: string; accountId: string; userId: string; lastFour: string; status: string; type: string; kind: string; nickname?: string }[]; page: { nextPage?: string; previousPage?: string } }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.mercury.com/reference/getusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | `string` | no | The id of the user to start after (exclusive). |
| `order` | query | `string` (`asc`, `desc`) | no | 'asc' by default. |

Returns `{ users: { userId: string; firstName: string; lastName: string; email: string; organizationRole: string }[]; page: { nextPage?: string; previousPage?: string } }`.

### `api.vendors.list(…)`

`GET /recipients` · [docs](<https://docs.mercury.com/reference/getrecipients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | From 1 to 1000; 1000 by default. |
| `start_after` | query | `string` | no | The id of the recipient to start after (exclusive). |
| `order` | query | `string` (`asc`, `desc`) | no | 'asc' by default. |

Returns `{ recipients: { id: string; name: string; status: string; emails: string[]; defaultPaymentMethod: string; nickname?: string; dateLastPaid?: string; isBusiness?: boolean }[]; page: { nextPage?: string; previousPage?: string } }`.

### `api.vendors.get(…)`

`GET /recipient/{recipientId}` · [docs](<https://docs.mercury.com/reference/getrecipient>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `recipientId` | path | `string` | yes |

Returns `{ id: string; name: string; status: string; emails: string[]; defaultPaymentMethod: string; nickname?: string; dateLastPaid?: string; isBusiness?: boolean }` (or `null` on 404).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `mercury-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/mercury`.
