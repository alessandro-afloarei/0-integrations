# Skio

Generated from [`src/catalogue/skio.ts`](../../src/catalogue/skio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://code.skio.com/>
- Import: `import { skio } from '0-integrations/catalogue/skio'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://graphql.skio.com/v1/graphql`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `API {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | A token from API in the Skio dashboard's left navigation. Skio's tokens have no permissions to narrow: this one reads and changes everything in the store, including customers' contact details and addresses, subscriptions, orders, products and the store's settings. It can bill, skip, pause and cancel subscriptions, change their payment methods, shipping addresses and prices, and make one-click login links into customers' portals. A revoked token can keep working for up to 10 minutes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.subscriptions.list(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Subscriptions($limit: Int, $offset: Int) { Subscriptions(limit: $limit, offset: $offset, order_by: {id: asc}) { id status storefrontUserId currencyCode nextBillingDate cancelledAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | `integer` | no | How many records a page holds. |

Yields `{ id: string; status: string; storefrontUserId: string; currencyCode: string; nextBillingDate?: string; cancelledAt?: string; createdAt: string; updatedAt: string }`.

Paged (`offset`), read with `for await`.

### `api.subscriptions.get(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Subscription($id: uuid!) { SubscriptionByPk(id: $id) { id status storefrontUserId currencyCode nextBillingDate cancelledAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The record's Skio ID, a UUID. |

Returns `{ data: { SubscriptionByPk?: { id: string; status: string; storefrontUserId: string; currencyCode: string; nextBillingDate?: string; cancelledAt?: string; createdAt: string; updatedAt: string } } }`.

### `api.orders.list(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Orders($limit: Int, $offset: Int) { Orders(limit: $limit, offset: $offset, order_by: {id: asc}) { id name platformNumber storefrontUserId currencyCode processedAt cancelledAt createdAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | `integer` | no | How many records a page holds. |

Yields `{ id: string; name?: string; platformNumber: string; storefrontUserId: string; currencyCode?: string; processedAt?: string; cancelledAt?: string; createdAt: string }`.

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Order($id: uuid!) { OrderByPk(id: $id) { id name platformNumber storefrontUserId currencyCode processedAt cancelledAt createdAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The record's Skio ID, a UUID. |

Returns `{ data: { OrderByPk?: { id: string; name?: string; platformNumber: string; storefrontUserId: string; currencyCode?: string; processedAt?: string; cancelledAt?: string; createdAt: string } } }`.

### `api.customers.list(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Customers($limit: Int, $offset: Int) { StorefrontUsers(limit: $limit, offset: $offset, order_by: {id: asc}) { id email firstName lastName phoneNumber platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | `integer` | no | How many records a page holds. |

Yields `{ id: string; email?: string; firstName?: string; lastName?: string; phoneNumber?: string; platformId?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.products.list(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Products($limit: Int, $offset: Int) { Products(limit: $limit, offset: $offset, order_by: {id: asc}) { id title status slug platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | `integer` | no | How many records a page holds. |

Yields `{ id: string; title?: string; status?: string; slug?: string; platformId?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

GraphQL (`POST` to base) · [docs](<https://code.skio.com/>)

```graphql
query Product($id: uuid!) { ProductByPk(id: $id) { id title status slug platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The record's Skio ID, a UUID. |

Returns `{ data: { ProductByPk?: { id: string; title?: string; status?: string; slug?: string; platformId?: string; createdAt?: string; updatedAt?: string } } }`.
