# RevenueCat

Generated from [`src/catalogue/revenuecat.ts`](../../src/catalogue/revenuecat.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `revenuecat`, imported from `0-integrations/catalogue/revenuecat`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.revenuecat.com/docs/projects/oauth-setup
- Base URL: `https://api.revenuecat.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://api.revenuecat.com/oauth2/authorize`; the code is exchanged at `https://api.revenuecat.com/oauth2/token`.

- Scopes asked: `project_configuration:projects:read`, `customer_information:customers:read`, `customer_information:subscriptions:read`, `customer_information:invoices:read`, `project_configuration:products:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.revenuecat.com/oauth2/token`.
- Revoke: none declared.

```ts
import { revenuecat } from '0-integrations/catalogue/revenuecat';

// In integrations({ ... }):
entries: [revenuecat],
oauth: { revenuecat: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/revenuecat; the person starts with a form posted to https://app.example.com/api/integrations/connect/revenuecat.
const api = await app.open(revenuecat, connectionId, owner);
const answer = await api?.customers.list({ project_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /projects/{project_id}/customers` · [docs](https://www.revenuecat.com/docs/api-v2/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |
| `search` | query | a string | no | Matched against the $email attribute (exact match), the app user IDs, store transaction ids and Apple order ids. |

Returns an object with `items` (a list, each an object with `id` (a string), `project_id` (a string), `first_seen_at` (an integer), `last_seen_at?` (an integer), `last_seen_country?` (a string), `last_seen_platform?` (a string)).

Paged (`nextUrl`): a walk reads the records at `items`.

### `customers.get`

`GET /projects/{project_id}/customers/{customer_id}` · [docs](https://www.revenuecat.com/docs/api-v2/customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `project_id` (a string), `first_seen_at` (an integer), `last_seen_at?` (an integer), `last_seen_country?` (a string), `last_seen_platform?` (a string), or null when it is not found.

### `subscriptions.list`

`GET /projects/{project_id}/customers/{customer_id}/subscriptions` · [docs](https://www.revenuecat.com/docs/api-v2/customer/resources)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Returns an object with `items` (a list, each an object with `id` (a string), `customer_id` (a string), `product_id?` (a string), `status` (a string), `starts_at` (an integer), `current_period_ends_at?` (an integer), `gives_access` (a boolean), `store` (a string)).

Paged (`nextUrl`): a walk reads the records at `items`.

### `subscriptions.get`

`GET /projects/{project_id}/subscriptions/{subscription_id}` · [docs](https://www.revenuecat.com/docs/api-v2/subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer_id` (a string), `product_id?` (a string), `status` (a string), `starts_at` (an integer), `current_period_ends_at?` (an integer), `gives_access` (a boolean), `store` (a string), or null when it is not found.

### `invoices.list`

`GET /projects/{project_id}/customers/{customer_id}/invoices` · [docs](https://www.revenuecat.com/docs/api-v2/invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Returns an object with `items` (a list, each an object with `id` (a string), `total_amount` (an object with `currency` (a string), `gross` (a number), `tax` (a number), `proceeds` (a number)), `issued_at` (an integer), `paid_at?` (an integer), `invoice_url?` (a string)).

Paged (`nextUrl`): a walk reads the records at `items`.

### `products.list`

`GET /projects/{project_id}/products` · [docs](https://www.revenuecat.com/docs/api-v2/product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Returns an object with `items` (a list, each an object with `id` (a string), `store_identifier` (a string), `type` (a string), `state` (a string), `created_at` (an integer), `app_id` (a string), `display_name?` (a string)).

Paged (`nextUrl`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-revenuecat-webhook-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `event.id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/revenuecat` once `webhooks: { secrets: { revenuecat: secret } }` holds the secret.
