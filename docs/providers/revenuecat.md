# RevenueCat

Generated from [`src/catalogue/revenuecat.ts`](../../src/catalogue/revenuecat.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.revenuecat.com/docs/projects/oauth-setup>
- Import: `import { revenuecat } from '0-integrations/catalogue/revenuecat'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.revenuecat.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.revenuecat` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.revenuecat.com/oauth2/authorize`; the code is exchanged at `https://api.revenuecat.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/revenuecat`.
- Scopes: `project_configuration:projects:read`, `customer_information:customers:read`, `customer_information:subscriptions:read`, `customer_information:invoices:read`, `project_configuration:products:read`.
- Refresh: `https://api.revenuecat.com/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /projects/{project_id}/customers` · [docs](<https://www.revenuecat.com/docs/api-v2/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | Records per page, 1 to 100 (20 by default). |
| `search` | query | `string` | no | Matched against the $email attribute (exact match), the app user IDs, store transaction ids and Apple order ids. |

Yields `{ id: string; project_id: string; first_seen_at: integer; last_seen_at?: integer; last_seen_country?: string; last_seen_platform?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.customers.get(…)`

`GET /projects/{project_id}/customers/{customer_id}` · [docs](<https://www.revenuecat.com/docs/api-v2/customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | path | `string` | yes |
| `customer_id` | path | `string` | yes |

Returns `{ id: string; project_id: string; first_seen_at: integer; last_seen_at?: integer; last_seen_country?: string; last_seen_platform?: string }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /projects/{project_id}/customers/{customer_id}/subscriptions` · [docs](<https://www.revenuecat.com/docs/api-v2/customer/resources>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | `string` | yes |  |
| `customer_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | Records per page, 1 to 100 (20 by default). |

Yields `{ id: string; customer_id: string; product_id?: string; status: string; starts_at: integer; current_period_ends_at?: integer; gives_access: boolean; store: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /projects/{project_id}/subscriptions/{subscription_id}` · [docs](<https://www.revenuecat.com/docs/api-v2/subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | path | `string` | yes |
| `subscription_id` | path | `string` | yes |

Returns `{ id: string; customer_id: string; product_id?: string; status: string; starts_at: integer; current_period_ends_at?: integer; gives_access: boolean; store: string }` (or `null` on 404).

### `api.invoices.list(…)`

`GET /projects/{project_id}/customers/{customer_id}/invoices` · [docs](<https://www.revenuecat.com/docs/api-v2/invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | `string` | yes |  |
| `customer_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | Records per page, 1 to 100 (20 by default). |

Yields `{ id: string; total_amount: { currency: string; gross: number; tax: number; proceeds: number }; issued_at: integer; paid_at?: integer; invoice_url?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.products.list(…)`

`GET /projects/{project_id}/products` · [docs](<https://www.revenuecat.com/docs/api-v2/product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | Records per page, 1 to 100 (20 by default). |

Yields `{ id: string; store_identifier: string; type: string; state: string; created_at: integer; app_id: string; display_name?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-revenuecat-webhook-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `event.id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/revenuecat`.
