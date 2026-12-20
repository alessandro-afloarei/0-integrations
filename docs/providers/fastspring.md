# FastSpring

Generated from [`src/catalogue/fastspring.ts`](../../src/catalogue/fastspring.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.fastspring.com/reference/api-overview>
- Import: `import { fastspring } from '0-integrations/catalogue/fastspring'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.fastspring.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{username}` and password `{password}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `username` | API username | the user |  |
| `password` | API password | the user, secret | From Developer Tools, APIs, API Credentials, where Create generates a username and password; the password is shown once. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://developer.fastspring.com/reference/list-all-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Only accounts with this email address. |
| `limit` | query | `integer` | no | 50 by default. |
| `page` | query | `integer` | no | Which page of results. |

Returns `{ page?: integer; nextPage?: integer; total?: integer; accounts: string[] }`.

### `api.accounts.get(…)`

`GET /accounts/{account_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-an-account>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `account_id` | path | `string` | yes |

Returns `{ id: string; contact?: { first?: string; last?: string; email?: string; company?: string; phone?: string }; country?: string; language?: string; url?: string }`.

### `api.accounts.create(…)`

`POST /accounts` · [docs](<https://developer.fastspring.com/reference/create-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | `{ first: string; last: string; email: string; company?: string; phone?: string }` | no |  |
| `country` | body | `string` | no | Two letters (ISO 3166-1 alpha-2); FastSpring recommends it. |
| `language` | body | `string` | no | Two letters (ISO 639). |

Returns `{ id: string; account?: string; result?: string }`.

### `api.accounts.update(…)`

`POST /accounts/{account_id}` · [docs](<https://developer.fastspring.com/reference/update-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes |  |
| `contact` | body | `{ email: string; first?: string; last?: string; company?: string; phone?: string }` | no | Its email is required whenever the contact is sent. |
| `address` | body | `{ line1?: string; line2?: string; city?: string; region?: string; country?: string; postalCode?: string }` | no |  |
| `country` | body | `string` | no |  |
| `language` | body | `string` | no |  |

Returns `{ id: string; account?: string; result?: string }`.

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developer.fastspring.com/reference/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `scope` | query | `string` (`all`, `live`, `test`) | no |  |
| `limit` | query | `integer` | no | 50 by default. |

Yields `string`.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{order_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-an-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `order_id` | path | `string` | yes |

Returns `{ id: string; reference?: string; completed?: boolean; live?: boolean; account?: string; currency?: string; total?: number; changedInSeconds?: integer }`.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.fastspring.com/reference/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default. |

Yields `{ id: string; state?: string; active?: boolean; account?: string; product?: string; currency?: string; autoRenew?: boolean; changedInSeconds?: integer }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-a-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ id: string; state?: string; active?: boolean; account?: string; product?: string; currency?: string; autoRenew?: boolean; changedInSeconds?: integer }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.fastspring.com/reference/list-all-product-paths>)

Returns `{ page?: integer; nextPage?: integer; total?: integer; products: string[] }`.

### `api.invoices.get(…)`

`GET /invoices/{invoiceId}` · [docs](<https://developer.fastspring.com/reference/getinvoicebyid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoiceId` | path | `string` | yes |

Returns `{ id: string; status?: string; orderReference?: string; companyName?: string; currency?: string; totalOrderValue?: number; createdOn?: string; dueDate?: string }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-fs-signature`.
Deduped on body `id` (per item in `events`); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/fastspring`.
