# Lago

Generated from [`src/catalogue/lago.ts`](../../src/catalogue/lago.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://getlago.com/docs/auth>
- Import: `import { lago } from '0-integrations/catalogue/lago'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Lago cluster | the user | `api.getlago.com` | `api.getlago.com`, `api.eu.getlago.com` | The cluster your organization is on: api.getlago.com (US) or api.eu.getlago.com (EU). |
| `apiKey` | API key | the user, secret |  |  | An organization API key from Developers, API keys; your organization's keys share one rate limit. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://getlago.com/docs/api-reference/customers/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_id` | query | `string` | no |  |
| `search_term` | query | `string` | no | Matches the name, first or last name, legal name, external id or email. |
| `per_page` | query | `integer` | no | 100 by default, 200 at most. |

Yields `{ lago_id: string; external_id: string; name?: string; email?: string; legal_name?: string; country?: string; currency?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{external_customer_id}` · [docs](<https://getlago.com/docs/api-reference/customers/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | path | `string` | yes | Your own id for the customer. |

Returns `{ customer: { lago_id: string; external_id: string; name?: string; email?: string; legal_name?: string; country?: string; currency?: string; created_at?: string } }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://getlago.com/docs/api-reference/customers/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | `{ external_id: string; name?: string; firstname?: string; lastname?: string; legal_name?: string; email?: string; phone?: string; url?: string; address_line1?: string; address_line2?: string; city?: string; state?: string; zipcode?: string; country?: string }` | yes | external\_id is your own unique id for the customer; country is ISO 3166-1 alpha-2. |

Returns `{ customer: { lago_id: string; external_id: string; name?: string; email?: string; legal_name?: string; country?: string; currency?: string; created_at?: string } }`.

### `api.invoices.list(…)`

`GET /invoices` · [docs](<https://getlago.com/docs/api-reference/invoices/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | `string` | no | Only this customer's (your own id for the customer). |
| `status` | query | `string` (`draft`, `finalized`, `failed`, `pending`, `voided`) | no |  |
| `per_page` | query | `integer` | no | 100 by default, 200 at most. |

Yields `{ lago_id: string; number?: string; status?: string; payment_status?: string; currency?: string; total_amount_cents?: integer; issuing_date?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /invoices/{lago_id}` · [docs](<https://getlago.com/docs/api-reference/invoices/get-specific>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `lago_id` | path | `string` | yes |

Returns `{ invoice: { lago_id: string; number?: string; status?: string; payment_status?: string; currency?: string; total_amount_cents?: integer; issuing_date?: string; created_at?: string } }` (or `null` on 404).

### `api.payments.list(…)`

`GET /payments` · [docs](<https://getlago.com/docs/api-reference/payments/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | `string` | no | Only this customer's (your own id for the customer). |
| `invoice_id` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 100 by default, 200 at most. |

Yields `{ lago_id: string; external_customer_id?: string; invoice_ids?: string[]; status?: string; payment_status?: string; type?: string; payable_type?: string; lago_payable_id?: string }`.

Paged (`page`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{lago_id}` · [docs](<https://getlago.com/docs/api-reference/payments/get-specific>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `lago_id` | path | `string` | yes |

Returns `{ payment: { lago_id: string; external_customer_id?: string; invoice_ids?: string[]; status?: string; payment_status?: string; type?: string; payable_type?: string; lago_payable_id?: string } }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://getlago.com/docs/api-reference/subscriptions/get-all>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_customer_id` | query | `string` | no | Only this customer's (your own id for the customer). |
| `plan_code` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 100 by default, 200 at most. |

Yields `{ lago_id: string; external_id: string; external_customer_id?: string; name?: string; plan_code?: string; status?: string; started_at?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{external_id}` · [docs](<https://getlago.com/docs/api-reference/subscriptions/get-specific>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_id` | path | `string` | yes | Your own id for the subscription. |
| `status` | query | `string` (`active`, `terminated`, `pending`, `canceled`, `incomplete`) | no | "By default, this endpoint only returns `active` subscriptions": another status here. |

Returns `{ subscription: { lago_id: string; external_id: string; external_customer_id?: string; name?: string; plan_code?: string; status?: string; started_at?: string; created_at?: string } }` (or `null` on 404).

### `api.plans.list(…)`

`GET /plans` · [docs](<https://getlago.com/docs/api-reference/plans/get-all-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 100 by default, 200 at most. |

Yields `{ lago_id: string; name?: string; code?: string; description?: string; interval?: string; amount_cents?: integer; amount_currency?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/lago`.
