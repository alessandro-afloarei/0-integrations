# Skio

Generated from [`src/catalogue/skio.ts`](../../src/catalogue/skio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://code.skio.com/>
- Id: `skio`, imported from `0-integrations/catalogue/skio`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://graphql.skio.com/v1/graphql`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `API {token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A token from API in the Skio dashboard's left navigation. Skio's tokens have no permissions to narrow: this one reads and changes everything in the store, including customers' contact details and addresses, subscriptions, orders, products and the store's settings. It can bill, skip, pause and cancel subscriptions, change their payment methods, shipping addresses and prices, and make one-click login links into customers' portals. A revoked token can keep working for up to 10 minutes. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.subscriptions.list(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Subscriptions($limit: Int, $offset: Int) { Subscriptions(limit: $limit, offset: $offset, order_by: {id: asc}) { id status storefrontUserId currencyCode nextBillingDate cancelledAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no | How many records a page holds. |

Yields each record: an object with `id` (a string), `status` (a string), `storefrontUserId` (a string), `currencyCode` (a string), `nextBillingDate?` (a string), `cancelledAt?` (a string), `createdAt` (a string), `updatedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.subscriptions.get(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Subscription($id: uuid!) { SubscriptionByPk(id: $id) { id status storefrontUserId currencyCode nextBillingDate cancelledAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The record's Skio ID, a UUID. |

Returns an object with `data` (an object with `SubscriptionByPk?` (an object with `id` (a string), `status` (a string), `storefrontUserId` (a string), `currencyCode` (a string), `nextBillingDate?` (a string), `cancelledAt?` (a string), `createdAt` (a string), `updatedAt` (a string))).

### `api.orders.list(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Orders($limit: Int, $offset: Int) { Orders(limit: $limit, offset: $offset, order_by: {id: asc}) { id name platformNumber storefrontUserId currencyCode processedAt cancelledAt createdAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no | How many records a page holds. |

Yields each record: an object with `id` (a string), `name?` (a string), `platformNumber` (a string), `storefrontUserId` (a string), `currencyCode?` (a string), `processedAt?` (a string), `cancelledAt?` (a string), `createdAt` (a string).

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Order($id: uuid!) { OrderByPk(id: $id) { id name platformNumber storefrontUserId currencyCode processedAt cancelledAt createdAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The record's Skio ID, a UUID. |

Returns an object with `data` (an object with `OrderByPk?` (an object with `id` (a string), `name?` (a string), `platformNumber` (a string), `storefrontUserId` (a string), `currencyCode?` (a string), `processedAt?` (a string), `cancelledAt?` (a string), `createdAt` (a string))).

### `api.customers.list(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Customers($limit: Int, $offset: Int) { StorefrontUsers(limit: $limit, offset: $offset, order_by: {id: asc}) { id email firstName lastName phoneNumber platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no | How many records a page holds. |

Yields each record: an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phoneNumber?` (a string), `platformId?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.products.list(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Products($limit: Int, $offset: Int) { Products(limit: $limit, offset: $offset, order_by: {id: asc}) { id title status slug platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no | How many records a page holds. |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `slug?` (a string), `platformId?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

GraphQL, `POST` to the base · [docs](<https://code.skio.com/>)

```graphql
query Product($id: uuid!) { ProductByPk(id: $id) { id title status slug platformId createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The record's Skio ID, a UUID. |

Returns an object with `data` (an object with `ProductByPk?` (an object with `id` (a string), `title?` (a string), `status?` (a string), `slug?` (a string), `platformId?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).
