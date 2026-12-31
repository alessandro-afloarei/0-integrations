# Saleor

Generated from [`src/catalogue/saleor.ts`](../../src/catalogue/saleor.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.saleor.io/api-usage/authentication>
- Import: `import { saleor } from '0-integrations/catalogue/saleor'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/graphql/`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Saleor API host | the user | The host of your Saleor API URL, the address that ends in /graphql/, without https:// and without /graphql/ (a Saleor Cloud environment's API URL is in its details: example.saleor.cloud), and its port if it is not 443 (shop.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | App token | the user, secret | The token of a local app (Extensions, then Add Extension, then Provide details manually) with the MANAGE\_ORDERS permission alone. It is the one permission orders require, and it also reads customers, warehouses and unpublished products. Saleor describes it as "Create, view and manage all orders data. Update order metadata." It also reads every payment and transaction, a card's first and last digits and its expiry among them. It creates, updates, confirms, fulfils, cancels, returns and refunds orders; a fulfilment can email the customer. It captures, voids and refunds payments, and marks orders paid. It changes an order's lines, discounts, notes, shipping, fulfilments and metadata. It creates, updates and deletes invoices, and sends them to the customer. It creates, completes and deletes draft orders. It changes the store's order settings across all channels. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/products/queries/products>)

```graphql
query Products($first: Int!, $after: String, $channel: String, $filter: ProductFilterInput) { products(first: $first, after: $after, channel: $channel, filter: $filter) { edges { node { id name slug created updatedAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |
| `channel` | variables | `string` | no | The slug of the channel whose data is returned; Saleor says only a staff user may leave it out. |
| `filter` | variables | `unknown` | no | The list's own filter input, as { "updatedAt": { "gte": "2026-01-01T00:00:00Z" } }. |

Yields `{ node: { id: string; name: string; slug: string; created: string; updatedAt: string } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter`, sent as `{"updatedAt":{"gte":"{since}"}}`.

### `api.products.get(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/products/queries/product>)

```graphql
query Product($id: ID!, $channel: String) { product(id: $id, channel: $channel) { id name slug created updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes |  |
| `channel` | variables | `string` | no | The slug of the channel whose data is returned; Saleor says only a staff user may leave it out. |

Returns `{ data: { product?: { id: string; name: string; slug: string; created: string; updatedAt: string } } }`.

### `api.orders.list(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/orders/queries/orders>)

```graphql
query Orders($first: Int!, $after: String, $filter: OrderFilterInput) { orders(first: $first, after: $after, filter: $filter) { edges { node { id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |
| `filter` | variables | `unknown` | no | The list's own filter input, as { "updatedAt": { "gte": "2026-01-01T00:00:00Z" } }. |

Yields `{ node: { id: string; number: string; status: string; created: string; updatedAt: string; total: { gross: { amount: number; currency: string } }; user?: { id: string }; lines: { id: string; productSku?: string; quantity: integer }[] } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter`, sent as `{"updatedAt":{"gte":"{since}"}}`.

### `api.orders.get(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/orders/queries/order>)

```graphql
query Order($id: ID!) { order(id: $id) { id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { order?: { id: string; number: string; status: string; created: string; updatedAt: string; total: { gross: { amount: number; currency: string } }; user?: { id: string }; lines: { id: string; productSku?: string; quantity: integer }[] } } }`.

### `api.customers.list(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/users/queries/customers>)

```graphql
query Customers($first: Int!, $after: String, $filter: CustomerFilterInput) { customers(first: $first, after: $after, filter: $filter) { edges { node { id email firstName lastName isActive dateJoined updatedAt defaultBillingAddress { phone streetAddress1 city postalCode country { code } } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |
| `filter` | variables | `unknown` | no | The list's own filter input, as { "updatedAt": { "gte": "2026-01-01T00:00:00Z" } }. |

Yields `{ node: { id: string; email: string; firstName: string; lastName: string; isActive: boolean; dateJoined: string; updatedAt: string; defaultBillingAddress?: { phone?: string; streetAddress1: string; city: string; postalCode: string; country: { code: string } } } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter`, sent as `{"updatedAt":{"gte":"{since}"}}`.

### `api.customers.get(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/users/queries/user>)

```graphql
query Customer($id: ID!) { user(id: $id) { id email firstName lastName isActive dateJoined updatedAt defaultBillingAddress { phone streetAddress1 city postalCode country { code } } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { user?: { id: string; email: string; firstName: string; lastName: string; isActive: boolean; dateJoined: string; updatedAt: string; defaultBillingAddress?: { phone?: string; streetAddress1: string; city: string; postalCode: string; country: { code: string } } } } }`.

### `api.warehouses.list(…)`

GraphQL (`POST` to base) · [docs](<https://docs.saleor.io/api-reference/products/queries/warehouses>)

```graphql
query Warehouses($first: Int!, $after: String) { warehouses(first: $first, after: $after) { edges { node { id name slug } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |

Yields `{ node: { id: string; name: string; slug: string } }`.

Paged (`cursor`), read with `for await`.

## Webhook

JWT (RS256, detached payload): `saleor-signature` holds the signed JWT; secret is JWKS JSON (`{ "keys": [...] }`).

Webhook endpoint: `<baseUrl>/webhooks/saleor`.
