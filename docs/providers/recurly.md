# Recurly

Generated from [`src/catalogue/recurly.ts`](../../src/catalogue/recurly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://recurly.com/developers/api/v2021-02-25/>
- Import: `import { recurly } from '0-integrations/catalogue/recurly'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | API host | the user | `v3.recurly.com` | `v3.recurly.com`, `v3.eu.recurly.com` | The API host of your site: v3.recurly.com, or v3.eu.recurly.com. |
| `apiKey` | Private API key | the user, secret |  |  | Your private API key, from Integrations, API Keys, in the Recurly admin. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/list_accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 200, 20 by default. |
| `email` | query | `string` | no | Only accounts with this exact email address. |

Yields `{ id: string; code?: string; state?: string; email?: string; first_name?: string; last_name?: string; company?: string; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.accounts.get(…)`

`GET /accounts/{account_id}` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/get_account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes | The account id, or its code as code-\<code\>. |

Returns `{ id: string; code?: string; state?: string; email?: string; first_name?: string; last_name?: string; company?: string; created_at?: string }`.

### `api.accounts.create(…)`

`POST /accounts` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/create_account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `code` | body | `string` | yes | Your own unique id for the account; it cannot change. |
| `email` | body | `string` | no |  |
| `first_name` | body | `string` | no |  |
| `last_name` | body | `string` | no |  |
| `company` | body | `string` | no |  |

Returns `{ id: string; code?: string; state?: string; email?: string; first_name?: string; last_name?: string; company?: string; created_at?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `idempotency-key`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/list_invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 200, 20 by default. |

Yields `{ id: string; number?: string; state?: string; type?: string; account?: { id?: string; code?: string }; currency?: string; total?: number; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoice_id}` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/get_invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | `string` | yes | The invoice id, or its number as number-\<number\>. |

Returns `{ id: string; number?: string; state?: string; type?: string; account?: { id?: string; code?: string }; currency?: string; total?: number; created_at?: string }` (or `null` on 404).

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/list_transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 200, 20 by default. |

Yields `{ id: string; type?: string; status?: string; account?: { id?: string; code?: string }; invoice?: { id?: string; number?: string }; currency?: string; amount?: number; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/get_transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `string` | yes |

Returns `{ id: string; type?: string; status?: string; account?: { id?: string; code?: string }; invoice?: { id?: string; number?: string }; currency?: string; amount?: number; created_at?: string }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/list_subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 200, 20 by default. |

Yields `{ id: string; state?: string; account?: { id?: string; code?: string }; plan?: { id?: string; code?: string }; currency?: string; current_period_ends_at?: string; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/get_subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ id: string; state?: string; account?: { id?: string; code?: string }; plan?: { id?: string; code?: string }; currency?: string; current_period_ends_at?: string; created_at?: string }` (or `null` on 404).

### `api.plans.list(…)`

`GET /plans` · [docs](<https://recurly.com/developers/api/v2021-02-25/#operation/list_plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 200, 20 by default. |

Yields `{ id: string; code: string; name: string; state?: string; interval_unit?: string; interval_length?: integer; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).
Deduped on `recurly-notification-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/recurly`.
