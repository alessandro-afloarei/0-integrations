# RevenueCat

Generated from [`src/catalogue/revenuecat.ts`](../../src/catalogue/revenuecat.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.revenuecat.com/docs/projects/oauth-setup>
- Id: `revenuecat`, imported from `0-integrations/catalogue/revenuecat`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.revenuecat.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.revenuecat` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.revenuecat.com/oauth2/authorize`; the code is exchanged at `https://api.revenuecat.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/revenuecat`.
- Scopes asked: `project_configuration:projects:read`, `customer_information:customers:read`, `customer_information:subscriptions:read`, `customer_information:invoices:read`, `project_configuration:products:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.revenuecat.com/oauth2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /projects/{project_id}/customers` · [docs](<https://www.revenuecat.com/docs/api-v2/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |
| `search` | query | a string | no | Matched against the $email attribute (exact match), the app user IDs, store transaction ids and Apple order ids. |

Yields each record: an object with `id` (a string), `project_id` (a string), `first_seen_at` (an integer), `last_seen_at?` (an integer), `last_seen_country?` (a string), `last_seen_platform?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.customers.get(…)`

`GET /projects/{project_id}/customers/{customer_id}` · [docs](<https://www.revenuecat.com/docs/api-v2/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |

Returns an object with `id` (a string), `project_id` (a string), `first_seen_at` (an integer), `last_seen_at?` (an integer), `last_seen_country?` (a string), `last_seen_platform?` (a string), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /projects/{project_id}/customers/{customer_id}/subscriptions` · [docs](<https://www.revenuecat.com/docs/api-v2/customer/resources>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Yields each record: an object with `id` (a string), `customer_id` (a string), `product_id?` (a string), `status` (a string), `starts_at` (an integer), `current_period_ends_at?` (an integer), `gives_access` (a boolean), `store` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /projects/{project_id}/subscriptions/{subscription_id}` · [docs](<https://www.revenuecat.com/docs/api-v2/subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `customer_id` (a string), `product_id?` (a string), `status` (a string), `starts_at` (an integer), `current_period_ends_at?` (an integer), `gives_access` (a boolean), `store` (a string), or `null` when it is not found.

### `api.invoices.list(…)`

`GET /projects/{project_id}/customers/{customer_id}/invoices` · [docs](<https://www.revenuecat.com/docs/api-v2/invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `customer_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Yields each record: an object with `id` (a string), `total_amount` (an object with `currency` (a string), `gross` (a number), `tax` (a number), `proceeds` (a number)), `issued_at` (an integer), `paid_at?` (an integer), `invoice_url?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.products.list(…)`

`GET /projects/{project_id}/products` · [docs](<https://www.revenuecat.com/docs/api-v2/product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `limit` | query | an integer | no | Records per page, 1 to 100 (20 by default). |

Yields each record: an object with `id` (a string), `store_identifier` (a string), `type` (a string), `state` (a string), `created_at` (an integer), `app_id` (a string), `display_name?` (a string).

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-revenuecat-webhook-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `event.id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/revenuecat`.
