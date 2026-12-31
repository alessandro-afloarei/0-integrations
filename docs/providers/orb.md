# Orb

Generated from [`src/catalogue/orb.ts`](../../src/catalogue/orb.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.withorb.com/api-reference/availability/check-availability>
- Import: `import { orb } from '0-integrations/catalogue/orb'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.withorb.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An API key issued in Orb's web application. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.withorb.com/api-reference/customer/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, 100 at most. |

Yields `{ id: string; external_customer_id?: string; name?: string; email?: string; currency?: string; timezone?: string; created_at?: string; balance?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://docs.withorb.com/api-reference/customer/fetch-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ id: string; external_customer_id?: string; name?: string; email?: string; currency?: string; timezone?: string; created_at?: string; balance?: string }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.withorb.com/api-reference/customer/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `email` | body | `string` | yes | Orb's address for the customer's notifications and receipts. |
| `external_customer_id` | body | `string` | no | Your own id for the customer, usable as its alias. |
| `timezone` | body | `string` | no | An IANA zone; it cannot be changed after the create. |
| `billing_address` | body | `{ country: string; line1?: string; line2?: string; city?: string; state?: string; postal_code?: string }` | no |  |
| `shipping_address` | body | `{ country: string; line1?: string; line2?: string; city?: string; state?: string; postal_code?: string }` | no |  |

Returns `{ id: string; external_customer_id?: string; name?: string; email?: string; currency?: string; timezone?: string; created_at?: string; balance?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 64 characters, sent as `idempotency-key`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://docs.withorb.com/api-reference/invoice/list-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no |  |
| `external_customer_id` | query | `string` | no |  |
| `subscription_id` | query | `string` | no |  |
| `status` | query | `string` (`draft`, `issued`, `paid`, `synced`, `void`) | no | Without it, "this only returns invoices that are issued, paid, or synced": drafts only with draft. |
| `limit` | query | `integer` | no | 20 by default, 100 at most. |

Yields `{ id: string; invoice_number?: string; status?: string; customer?: { id?: string; external_customer_id?: string }; currency?: string; total?: string; due_date?: string; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{invoice_id}` · [docs](<https://docs.withorb.com/api-reference/invoice/fetch-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoice_id` | path | `string` | yes |

Returns `{ id: string; invoice_number?: string; status?: string; customer?: { id?: string; external_customer_id?: string }; currency?: string; total?: string; due_date?: string; created_at?: string }` (or `null` on 404).

### `api.invoices.create(…)`

`POST /invoices` · [docs](<https://docs.withorb.com/api-reference/invoice/create-a-one-off-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | body | `string` | no |  |
| `external_customer_id` | body | `string` | no |  |
| `currency` | body | `string` | yes | ISO 4217; the customer's currency where it has one. |
| `invoice_date` | body | `string` | yes | An ISO 8601 date or timestamp in the customer's zone, at most a year ahead. |
| `line_items` | body | `{ name: string; quantity: number; start_date: string; end_date: string; item_id: string; model_type: "unit"; unit_config: { unit_amount: string } }[]` | yes | At least one line: each its name, quantity, service dates, Orb item id and unit price (unit\_amount, a decimal string). |
| `memo` | body | `string` | no |  |
| `will_auto_issue` | body | `false` | yes | Always false: the invoice stays a draft. |

Require at least one set: `customer_id`; or `external_customer_id`.

Returns `{ id: string; invoice_number?: string; status?: string; customer?: { id?: string; external_customer_id?: string }; currency?: string; total?: string; due_date?: string; created_at?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 64 characters, sent as `idempotency-key`.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.withorb.com/api-reference/subscription/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no |  |
| `external_customer_id` | query | `string` | no |  |
| `status` | query | `string` (`active`, `ended`, `upcoming`) | no |  |
| `limit` | query | `integer` | no | 20 by default, 100 at most. |

Yields `{ id: string; name?: string; status?: string; customer?: { id?: string; external_customer_id?: string }; plan?: { id?: string; name?: string }; start_date?: string; end_date?: string; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://docs.withorb.com/api-reference/subscription/fetch-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `subscription_id` | path | `string` | yes |

Returns `{ id: string; name?: string; status?: string; customer?: { id?: string; external_customer_id?: string }; plan?: { id?: string; name?: string }; start_date?: string; end_date?: string; created_at?: string }` (or `null` on 404).

### `api.plans.list(…)`

`GET /plans` · [docs](<https://docs.withorb.com/api-reference/plan/list-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`active`, `archived`, `draft`) | no |  |
| `limit` | query | `integer` | no | 20 by default, 100 at most. |

Yields `{ id: string; name?: string; external_plan_id?: string; status?: string; currency?: string; description?: string; created_at?: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of `v1:{timestamp}:{body}` (hex) in `x-orb-signature`, any `v1` piece.
Timestamp in `x-orb-timestamp` (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/orb`.
