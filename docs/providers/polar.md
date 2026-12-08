# Polar

Generated from [`src/catalogue/polar.ts`](../../src/catalogue/polar.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://polar.sh/docs/integrate/oauth2/connect>
- Id: `polar`, imported from `0-integrations/catalogue/polar`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.polar.sh/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.polar` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://polar.sh/oauth2/authorize`; the code is exchanged at `https://api.polar.sh/v1/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/polar`.
- Scopes asked: `organizations:read`, `customers:read`, `customers:write`, `orders:read`, `subscriptions:read`, `products:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.polar.sh/v1/oauth2/token`.
- Revoke: RFC 7009 at `https://api.polar.sh/v1/oauth2/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(polar, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Organization access token | the person, secret |  |  | For your own organization: a token from Settings → Access Tokens (polar\_oat\_…), production's own, with organizations:read, which sign-in reads, and what your calls need: customers:read, customers:write, orders:read, subscriptions:read, products:read. It expires as set when made, or never. An app or service for other Polar users connects with OAuth instead. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers/` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | An exact email address. |
| `query` | query | a string | no | Matches the name, email or external ID. |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string).

Paged (`page`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/get-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string), or `null` when it is not found.

### `api.customers.create(…)`

`POST /customers/` · [docs](<https://polar.sh/docs/api-reference/2026-10/customers/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes | Unique within the organization. |
| `name` | body | a string, or null | no |  |
| `external_id` | body | a string, or null | no | The customer's ID in your system, unique in the organization; it cannot be changed later. |
| `organization_id` | body | a string | yes | The organization owning the customer: the connection's account id. Polar: "Required unless you use an organization token." |

Returns an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string).

### `api.orders.list(…)`

`GET /orders/` · [docs](<https://polar.sh/docs/api-reference/2026-10/orders/list-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `subscription_id` | query | a string | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `status` (a string), `paid` (a boolean), `total_amount` (an integer), `currency` (a string), `customer_id` (a string), `invoice_number?` (a string), `created_at` (a string).

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/orders/get-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status` (a string), `paid` (a boolean), `total_amount` (an integer), `currency` (a string), `customer_id` (a string), `invoice_number?` (a string), `created_at` (a string), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /subscriptions/` · [docs](<https://polar.sh/docs/api-reference/2026-10/subscriptions/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `active` | query | a boolean | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `status` (a string), `amount` (an integer), `currency` (a string), `recurring_interval` (a string), `customer_id` (a string), `current_period_end` (a string), `created_at` (a string).

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{id}` · [docs](<https://polar.sh/docs/api-reference/2026-10/subscriptions/get-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status` (a string), `amount` (an integer), `currency` (a string), `recurring_interval` (a string), `customer_id` (a string), `current_period_end` (a string), `created_at` (a string), or `null` when it is not found.

### `api.products.list(…)`

`GET /products/` · [docs](<https://polar.sh/docs/api-reference/2026-10/products/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `is_archived` | query | a boolean | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Yields each record: an object with `id` (a string), `name` (a string), `description?` (a string), `recurring_interval?` (a string), `is_archived` (a boolean), `created_at` (a string).

Paged (`page`), read with `for await`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/polar`.
