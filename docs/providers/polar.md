# Polar

Generated from [`src/catalogue/polar.ts`](../../src/catalogue/polar.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://polar.sh/docs/integrate/oauth2/connect>
- Import: `import { polar } from '0-integrations/catalogue/polar'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.polar.sh/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.polar` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://polar.sh/oauth2/authorize`; the code is exchanged at `https://api.polar.sh/v1/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/polar`.
- Scopes: `organizations:read`, `customers:read`, `customers:write`, `orders:read`, `subscriptions:read`, `products:read`.
- Refresh: `https://api.polar.sh/v1/oauth2/token`.
- Revoke: RFC 7009 at `https://api.polar.sh/v1/oauth2/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(polar, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Organization access token | the user, secret | For your own organization: a token from Settings → Access Tokens (polar\_oat\_…), production's own, with organizations:read, which sign-in reads, and what your calls need: customers:read, customers:write, orders:read, subscriptions:read, products:read. It expires as set when made, or never. An app or service for other Polar users connects with OAuth instead. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers/` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | An exact email address. |
| `query` | query | `string` | no | Matches the name, email or external ID. |
| `organization_id` | query | `string` | no | Filter by organization ID. |
| `limit` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ id: string; email?: string; name?: string; type: string; external_id?: string; organization_id?: string; created_at: string; modified_at?: string }`.

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/get-customer>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; name?: string; type: string; external_id?: string; organization_id?: string; created_at: string; modified_at?: string }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers/` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes | Unique within the organization. |
| `name` | body | `string` or `null` | no |  |
| `external_id` | body | `string` or `null` | no | The customer's ID in your system, unique in the organization; it cannot be changed later. |
| `organization_id` | body | `string` | yes | The organization owning the customer: the connection's account id. Polar: "Required unless you use an organization token." |

Returns `{ id: string; email?: string; name?: string; type: string; external_id?: string; organization_id?: string; created_at: string; modified_at?: string }`.

### `api.orders.list(…)`

`GET /orders/` · [docs](<https://polar.sh/docs/api-reference/2026-10/orders/list-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no |  |
| `subscription_id` | query | `string` | no |  |
| `organization_id` | query | `string` | no | Filter by organization ID. |
| `limit` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ id: string; status: string; paid: boolean; total_amount: integer; currency: string; customer_id: string; invoice_number?: string; created_at: string }`.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/orders/get-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; status: string; paid: boolean; total_amount: integer; currency: string; customer_id: string; invoice_number?: string; created_at: string }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions/` · [docs](<https://polar.sh/docs/api-reference/2026-10/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | `string` | no |  |
| `active` | query | `boolean` | no |  |
| `organization_id` | query | `string` | no | Filter by organization ID. |
| `limit` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ id: string; status: string; amount: integer; currency: string; recurring_interval: string; customer_id: string; current_period_end: string; created_at: string }`.

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/subscriptions/get-subscription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; status: string; amount: integer; currency: string; recurring_interval: string; customer_id: string; current_period_end: string; created_at: string }` (or `null` on 404).

### `api.products.list(…)`

`GET /products/` · [docs](<https://polar.sh/docs/api-reference/2026-10/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `is_archived` | query | `boolean` | no |  |
| `organization_id` | query | `string` | no | Filter by organization ID. |
| `limit` | query | `integer` | no | 10 by default, at most 100. |

Yields `{ id: string; name: string; description?: string; recurring_interval?: string; is_archived: boolean; created_at: string }`.

Paged (`page`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/polar`.
