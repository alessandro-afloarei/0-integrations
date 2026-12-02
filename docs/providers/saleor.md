# Saleor

Generated from [`src/catalogue/saleor.ts`](../../src/catalogue/saleor.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `saleor`, imported from `0-integrations/catalogue/saleor`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.saleor.io/api-usage/authentication
- Base URL: `https://{host}/graphql/`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Saleor API host | the person |  |  | The host of your Saleor API URL, the address that ends in /graphql/, without https:// and without /graphql/ (a Saleor Cloud environment's API URL is in its details: example.saleor.cloud), and its port if it is not 443 (shop.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | App token | the person, secret |  |  | The token of a local app (Extensions, then Add Extension, then Provide details manually) with the MANAGE_ORDERS permission alone. It is the one permission orders require, and it also reads customers, warehouses and unpublished products. Saleor describes it as "Create, view and manage all orders data. Update order metadata." It also reads every payment and transaction, a card's first and last digits and its expiry among them. It creates, updates, confirms, fulfils, cancels, returns and refunds orders; a fulfilment can email the customer. It captures, voids and refunds payments, and marks orders paid. It changes an order's lines, discounts, notes, shipping, fulfilments and metadata. It creates, updates and deletes invoices, and sends them to the customer. It creates, completes and deletes draft orders. It changes the store's order settings across all channels. |

```ts
import { saleor } from '0-integrations/catalogue/saleor';

// In integrations({ ... }):
entries: [saleor],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/saleor.
const api = await app.open(saleor, connectionId, owner);
const answer = await api?.products.list({ first: … });
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/products/queries/products)

```graphql
query Products($first: Int!, $after: String, $channel: String) { products(first: $first, after: $after, channel: $channel) { edges { node { id name slug created updatedAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |
| `channel` | variables | a string | no | The slug of the channel whose data is returned; Saleor says only a staff user may leave it out. |

Returns an object with `data` (an object with `products` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `name` (a string), `slug` (a string), `created` (a string), `updatedAt` (a string))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.products.edges`.

### `products.get`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/products/queries/product)

```graphql
query Product($id: ID!, $channel: String) { product(id: $id, channel: $channel) { id name slug created updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |
| `channel` | variables | a string | no | The slug of the channel whose data is returned; Saleor says only a staff user may leave it out. |

Returns an object with `data` (an object with `product?` (an object with `id` (a string), `name` (a string), `slug` (a string), `created` (a string), `updatedAt` (a string))).

### `orders.list`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/orders/queries/orders)

```graphql
query Orders($first: Int!, $after: String) { orders(first: $first, after: $after) { edges { node { id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |

Returns an object with `data` (an object with `orders` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `number` (a string), `status` (a string), `created` (a string), `updatedAt` (a string), `total` (an object with `gross` (an object with `amount` (a number), `currency` (a string))), `user?` (an object with `id` (a string)), `lines` (a list, each an object with `id` (a string), `productSku?` (a string), `quantity` (an integer)))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.orders.edges`.

### `orders.get`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/orders/queries/order)

```graphql
query Order($id: ID!) { order(id: $id) { id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `order?` (an object with `id` (a string), `number` (a string), `status` (a string), `created` (a string), `updatedAt` (a string), `total` (an object with `gross` (an object with `amount` (a number), `currency` (a string))), `user?` (an object with `id` (a string)), `lines` (a list, each an object with `id` (a string), `productSku?` (a string), `quantity` (an integer)))).

### `customers.list`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/users/queries/customers)

```graphql
query Customers($first: Int!, $after: String) { customers(first: $first, after: $after) { edges { node { id email firstName lastName isActive dateJoined updatedAt defaultBillingAddress { phone streetAddress1 city postalCode country { code } } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |

Returns an object with `data` (an object with `customers` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `email` (a string), `firstName` (a string), `lastName` (a string), `isActive` (a boolean), `dateJoined` (a string), `updatedAt` (a string), `defaultBillingAddress?` (an object with `phone?` (a string), `streetAddress1` (a string), `city` (a string), `postalCode` (a string), `country` (an object with `code` (a string))))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.customers.edges`.

### `customers.get`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/users/queries/user)

```graphql
query Customer($id: ID!) { user(id: $id) { id email firstName lastName isActive dateJoined updatedAt defaultBillingAddress { phone streetAddress1 city postalCode country { code } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `user?` (an object with `id` (a string), `email` (a string), `firstName` (a string), `lastName` (a string), `isActive` (a boolean), `dateJoined` (a string), `updatedAt` (a string), `defaultBillingAddress?` (an object with `phone?` (a string), `streetAddress1` (a string), `city` (a string), `postalCode` (a string), `country` (an object with `code` (a string))))).

### `warehouses.list`

GraphQL, `POST` to the base · [docs](https://docs.saleor.io/api-reference/products/queries/warehouses)

```graphql
query Warehouses($first: Int!, $after: String) { warehouses(first: $first, after: $after) { edges { node { id name slug } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many a page holds, at most 100; `hasNextPage` is calculated only with `first`. |

Returns an object with `data` (an object with `warehouses` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `name` (a string), `slug` (a string))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.warehouses.edges`.
