# Tiendanube

Generated from [`src/catalogue/tiendanube.ts`](../../src/catalogue/tiendanube.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://nuvemshop.dev/en-US/api/authentication>
- Id: `tiendanube`, imported from `0-integrations/catalogue/tiendanube`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.tiendanube.com/2026-11/{userId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.tiendanube` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://www.tiendanube.com/apps/{clientId}/authorize`; the code is exchanged at `https://www.tiendanube.com/apps/authorize/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{userId}`: kept at sign-in from the token answer's `user_id`, else the token answer's `store_id`.

Before consenting, the person reads: “The store owner approves the scopes the app set in Tiendanube's Partners Portal: read\_products, read\_orders and read\_customers for these reads. Orders show buyers' names, emails, phones, identification numbers and addresses; customers their names, emails, phones, identification numbers and addresses. The token does not expire: a new connection of the same app to the store, or uninstalling the app, ends it. A public app is listed after Tiendanube's homologation.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/tiendanube`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://www.tiendanube.com/apps/authorize/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

`GET /products` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Yields each record: an object with `id` (an integer), `brand?` (a string), `published?` (a boolean), `visibility?` (a string), `requires_shipping?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.products.get(…)`

`GET /products/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/product>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `brand?` (a string), `published?` (a boolean), `visibility?` (a string), `requires_shipping?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `created_at_min` | query | a string | no | Orders created after this ISO 8601 date. |
| `created_at_max` | query | a string | no | Orders created before this ISO 8601 date. |
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Yields each record: an object with `id` (an integer), `status?` (a string), `payment_status?` (a string), `total?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string), `customer?` (an object with `id?` (an integer)).

Paged (`linkHeader`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `payment_status?` (a string), `total?` (a string), `currency?` (a string), `created_at?` (a string), `updated_at?` (a string), `customer?` (an object with `id?` (an integer)).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | How many records a page holds, 30 by default, at most 200. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{id}` · [docs](<https://nuvemshop.dev/en-US/api/resources/2026-11/customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-linkedstore-hmac-sha256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/tiendanube`.
