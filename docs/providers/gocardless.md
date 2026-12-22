# GoCardless

Generated from [`src/catalogue/gocardless.ts`](../../src/catalogue/gocardless.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.gocardless.com/docs/api-reference/oauth-reference>
- Import: `import { gocardless } from '0-integrations/catalogue/gocardless'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.gocardless.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.gocardless` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://connect.gocardless.com/oauth/authorize`; the code is exchanged at `https://connect.gocardless.com/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/gocardless`.
- Scopes: `read_only`.
- Refresh: `https://connect.gocardless.com/oauth/access_token`.
- Revoke: RFC 7009 at `https://connect.gocardless.com/oauth/revoke`, sending access token.

### Key

Use `signInWith(gocardless, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For your own GoCardless account: a live access token from Developers, then Create access token, in your dashboard. An app for other GoCardless accounts connects with OAuth 2, as GoCardless requires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.gocardless.com/docs/api-reference/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page: 50 by default, at most 500. |

Yields `{ id: string; created_at?: string; email?: string; given_name?: string; family_name?: string; company_name?: string; country_code?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://docs.gocardless.com/docs/api-reference/customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ customers: { id: string; created_at?: string; email?: string; given_name?: string; family_name?: string; company_name?: string; country_code?: string } }` (or `null` on 404).

### `api.payments.list(…)`

`GET /payments` · [docs](<https://docs.gocardless.com/docs/api-reference/payment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page: 50 by default, at most 500. |
| `customer` | query | `string` | no | Only the payments of this customer (its CU id). |

Yields `{ id: string; created_at: string; amount: integer; currency: string; status: string; charge_date?: string; description?: string; links?: { mandate?: string; subscription?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{payment_id}` · [docs](<https://docs.gocardless.com/docs/api-reference/payment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `payment_id` | path | `string` | yes |

Returns `{ payments: { id: string; created_at: string; amount: integer; currency: string; status: string; charge_date?: string; description?: string; links?: { mandate?: string; subscription?: string } } }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.gocardless.com/docs/api-reference/subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page: 50 by default, at most 500. |
| `customer` | query | `string` | no | Only the subscriptions of this customer (its CU id). |

Yields `{ id: string; created_at?: string; name?: string; amount?: integer; currency?: string; interval_unit?: string; status?: string; links?: { mandate?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://docs.gocardless.com/docs/api-reference/subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ subscriptions: { id: string; created_at?: string; name?: string; amount?: integer; currency?: string; interval_unit?: string; status?: string; links?: { mandate?: string } } }` (or `null` on 404).

### `api.refunds.list(…)`

`GET /refunds` · [docs](<https://docs.gocardless.com/docs/api-reference/refund>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page: 50 by default, at most 500. |
| `payment` | query | `string` | no | Only the refunds of this payment (its PM id). |

Yields `{ id: string; created_at: string; amount: integer; currency: string; status: string; reference?: string; links?: { payment?: string; mandate?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.refunds.get(…)`

`GET /refunds/{refund_id}` · [docs](<https://docs.gocardless.com/docs/api-reference/refund>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `refund_id` | path | `string` | yes |

Returns `{ refunds: { id: string; created_at: string; amount: integer; currency: string; status: string; reference?: string; links?: { payment?: string; mandate?: string } } }` (or `null` on 404).

### `api.payouts.list(…)`

`GET /payouts` · [docs](<https://docs.gocardless.com/docs/api-reference/payout>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Records per page: 50 by default, at most 500. |

Yields `{ id: string; created_at: string; amount: integer; deducted_fees: integer; currency: string; reference: string; status: string; arrival_date?: string }`.

Paged (`cursor`), read with `for await`.

### `api.payouts.get(…)`

`GET /payouts/{payout_id}` · [docs](<https://docs.gocardless.com/docs/api-reference/payout>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `payout_id` | path | `string` | yes |

Returns `{ payouts: { id: string; created_at: string; amount: integer; deducted_fees: integer; currency: string; reference: string; status: string; arrival_date?: string } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `webhook-signature`.
Deduped on body `id` (per item in `events`); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/gocardless`.
