# Razorpay

Generated from [`src/catalogue/razorpay.ts`](../../src/catalogue/razorpay.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://razorpay.com/docs/api/authentication>
- Import: `import { razorpay } from '0-integrations/catalogue/razorpay'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.razorpay.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.razorpay` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.razorpay.com/authorize`; the code is exchanged at `https://auth.razorpay.com/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/razorpay`.
- Scopes: `read_only`.
- Refresh: `https://auth.razorpay.com/token`.
- Revoke: client-authenticated `POST https://auth.razorpay.com/revoke` with refresh token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(razorpay, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{keyId}` and password `{keySecret}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `keyId` | Key ID | the user |  |
| `keySecret` | Key secret | the user, secret | For your own Razorpay account: the key id and secret from API Keys in the Dashboard (live or test mode). A Technology Partner's app for other businesses connects with OAuth 2, as Razorpay requires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://razorpay.com/docs/api/customers/fetch-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | Records per page: 10 by default, at most 100. |

Yields `{ id: string; name?: string; email?: string; contact?: string; gstin?: string; created_at?: integer }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://razorpay.com/docs/api/customers/fetch-with-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; email?: string; contact?: string; gstin?: string; created_at?: integer }` (or `null` on 404).

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://razorpay.com/docs/api/payments/invoices/fetch-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | Records per page: 10 by default, at most 100. |
| `customer_id` | query | `string` | no | Only the invoices of this customer. |

Yields `{ id: string; invoice_number?: string; customer_id?: string; status?: string; amount?: integer; currency?: string; short_url?: string; issued_at?: integer }`.

Paged (`offset`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{id}` · [docs](<https://razorpay.com/docs/api/payments/invoices/fetch-with-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; invoice_number?: string; customer_id?: string; status?: string; amount?: integer; currency?: string; short_url?: string; issued_at?: integer }` (or `null` on 404).

### `api.payments.list(…)`

`GET /payments` · [docs](<https://razorpay.com/docs/api/payments/fetch-all-payments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | Records per page: 10 by default, at most 100. |

Yields `{ id: string; amount?: integer; currency?: string; status?: string; method?: string; order_id?: string; captured?: boolean; created_at?: integer }`.

Paged (`offset`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{id}` · [docs](<https://razorpay.com/docs/api/payments/fetch-with-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; amount?: integer; currency?: string; status?: string; method?: string; order_id?: string; captured?: boolean; created_at?: integer }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | Records per page: 10 by default, at most 100. |
| `plan_id` | query | `string` | no |  |

Yields `{ id: string; plan_id?: string; customer_id?: string; status?: string; current_start?: integer; current_end?: integer; total_count?: integer; paid_count?: integer }`.

Paged (`offset`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; plan_id?: string; customer_id?: string; status?: string; current_start?: integer; current_end?: integer; total_count?: integer; paid_count?: integer }` (or `null` on 404).

### `api.plans.list(…)`

`GET /plans` · [docs](<https://razorpay.com/docs/api/payments/subscriptions/fetch-all-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | Records per page: 10 by default, at most 100. |

Yields `{ id: string; period?: string; interval?: integer; item?: unknown; created_at?: integer }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-razorpay-signature`.

Webhook endpoint: `<baseUrl>/webhooks/razorpay`.
