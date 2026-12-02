# Polar

Generated from [`src/catalogue/polar.ts`](../../src/catalogue/polar.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `polar`, imported from `0-integrations/catalogue/polar`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://polar.sh/docs/integrate/oauth2/connect
- Base URL: `https://api.polar.sh/v1`

## Sign-in

### OAuth 2

The person consents at `https://polar.sh/oauth2/authorize`; the code is exchanged at `https://api.polar.sh/v1/oauth2/token`.

- Scopes asked: `organizations:read`, `customers:read`, `customers:write`, `orders:read`, `subscriptions:read`, `products:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.polar.sh/v1/oauth2/token`.
- Revoke: RFC 7009 at `https://api.polar.sh/v1/oauth2/revoke`, the refresh and access token.

```ts
import { polar } from '0-integrations/catalogue/polar';

// In integrations({ ... }):
entries: [polar],
oauth: { polar: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/polar; the person starts with a form posted to https://app.example.com/api/integrations/connect/polar.
const api = await app.open(polar, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Organization access token | the person, secret |  |  | For your own organization: a token from Settings → Access Tokens (polar_oat_…), production's own, with organizations:read, which sign-in reads, and what your calls need: customers:read, customers:write, orders:read, subscriptions:read, products:read. It expires as set when made, or never. An app or service for other Polar users connects with OAuth instead. |

```ts
import { polar } from '0-integrations/catalogue/polar';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(polar, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/polar.
const api = await app.open(polar, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers/` · [docs](https://polar.sh/docs/api-reference/2026-10/customers/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | An exact email address. |
| `query` | query | a string | no | Matches the name, email or external ID. |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `customers.get`

`GET /customers/{id}` · [docs](https://polar.sh/docs/api-reference/2026-10/customers/get-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string), or null when it is not found.

### `customers.create`

`POST /customers/` · [docs](https://polar.sh/docs/api-reference/2026-10/customers/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes | Unique within the organization. |
| `name` | body | a string, or null | no |  |
| `external_id` | body | a string, or null | no | The customer's ID in your system, unique in the organization; it cannot be changed later. |
| `organization_id` | body | a string | yes | The organization owning the customer: the connection's account id. Polar: "Required unless you use an organization token." |

Returns an object with `id` (a string), `email?` (a string), `name?` (a string), `type` (a string), `external_id?` (a string), `organization_id?` (a string), `created_at` (a string), `modified_at?` (a string).

### `orders.list`

`GET /orders/` · [docs](https://polar.sh/docs/api-reference/2026-10/orders/list-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `subscription_id` | query | a string | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `status` (a string), `paid` (a boolean), `total_amount` (an integer), `currency` (a string), `customer_id` (a string), `invoice_number?` (a string), `created_at` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `orders.get`

`GET /orders/{id}` · [docs](https://polar.sh/docs/api-reference/2026-10/orders/get-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status` (a string), `paid` (a boolean), `total_amount` (an integer), `currency` (a string), `customer_id` (a string), `invoice_number?` (a string), `created_at` (a string), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions/` · [docs](https://polar.sh/docs/api-reference/2026-10/subscriptions/list-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | query | a string | no |  |
| `active` | query | a boolean | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `status` (a string), `amount` (an integer), `currency` (a string), `recurring_interval` (a string), `customer_id` (a string), `current_period_end` (a string), `created_at` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `subscriptions.get`

`GET /subscriptions/{id}` · [docs](https://polar.sh/docs/api-reference/2026-10/subscriptions/get-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status` (a string), `amount` (an integer), `currency` (a string), `recurring_interval` (a string), `customer_id` (a string), `current_period_end` (a string), `created_at` (a string), or null when it is not found.

### `products.list`

`GET /products/` · [docs](https://polar.sh/docs/api-reference/2026-10/products/list-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `is_archived` | query | a boolean | no |  |
| `organization_id` | query | a string | no | Filter by organization ID. |
| `limit` | query | an integer | no | 10 by default, at most 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `name` (a string), `description?` (a string), `recurring_interval?` (a string), `is_archived` (a boolean), `created_at` (a string)).

Paged (`page`): a walk reads the records at `items`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/polar` once `webhooks: { secrets: { polar: secret } }` holds the secret.
