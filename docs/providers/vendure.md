# Vendure

Generated from [`src/catalogue/vendure.ts`](../../src/catalogue/vendure.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.vendure.io/current/framework/developer-guide/api-keys>
- Id: `vendure`, imported from `0-integrations/catalogue/vendure`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/admin-api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `vendure-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Vendure server | the person |  |  | The host name of your Vendure server, with its port when it is not 443 (shop.example.com, shop.example.com:3000), without https://. Its Admin API must be at /admin-api, the default path. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | API key | the person, secret |  |  | An API key from Settings \> API Keys in the Vendure dashboard, on Vendure 3.6.0 or later with 'api-key' in authOptions.tokenMethod (a server without it ignores the key) and the default vendure-api-key header. Give it a role with only the ReadCatalog, ReadOrder and ReadCustomer permissions: a key does everything its roles allow. Those three read products, variants, collections, facets and assets; orders with their payments, refunds and fulfilments; and customers and customer groups, with customers' names, emails, phone numbers and addresses. |
| `channelToken` | Channel token | the person, optional |  |  | Only for a key made in a channel other than the default one: that channel's token. Leave it blank to read the default channel, which contains every entity. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.products.list(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#products>)

```graphql
query Products($skip: Int, $take: Int) { products(options: { skip: $skip, take: $take }) { items { id name slug enabled createdAt updatedAt } totalItems } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `take` | variables | an integer | no | How many records a page holds, at most the server's adminListQueryLimit (1000 by default). |

Yields each record: an object with `id` (a string), `name` (a string), `slug` (a string), `enabled` (a boolean), `createdAt` (a string), `updatedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.products.get(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#product>)

```graphql
query Product($id: ID!) { product(id: $id) { id name slug enabled createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `product?` (an object with `id` (a string), `name` (a string), `slug` (a string), `enabled` (a boolean), `createdAt` (a string), `updatedAt` (a string))).

### `api.orders.list(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#orders>)

```graphql
query Orders($skip: Int, $take: Int) { orders(options: { skip: $skip, take: $take }) { items { id code state orderPlacedAt updatedAt totalWithTax currencyCode customer { id } } totalItems } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `take` | variables | an integer | no | How many records a page holds, at most the server's adminListQueryLimit (1000 by default). |

Yields each record: an object with `id` (a string), `code` (a string), `state` (a string), `orderPlacedAt?` (a string), `updatedAt` (a string), `totalWithTax` (a number), `currencyCode` (a string), `customer?` (an object with `id` (a string)).

Paged (`offset`), read with `for await`.

### `api.orders.get(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#order>)

```graphql
query Order($id: ID!) { order(id: $id) { id code state orderPlacedAt updatedAt totalWithTax currencyCode customer { id } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `order?` (an object with `id` (a string), `code` (a string), `state` (a string), `orderPlacedAt?` (a string), `updatedAt` (a string), `totalWithTax` (a number), `currencyCode` (a string), `customer?` (an object with `id` (a string)))).

### `api.customers.list(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#customers>)

```graphql
query Customers($skip: Int, $take: Int) { customers(options: { skip: $skip, take: $take }) { items { id firstName lastName emailAddress phoneNumber createdAt updatedAt } totalItems } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `take` | variables | an integer | no | How many records a page holds, at most the server's adminListQueryLimit (1000 by default). |

Yields each record: an object with `id` (a string), `firstName` (a string), `lastName` (a string), `emailAddress` (a string), `phoneNumber?` (a string), `createdAt` (a string), `updatedAt` (a string).

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

GraphQL, `POST` to the base · [docs](<https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries#customer>)

```graphql
query Customer($id: ID!) { customer(id: $id) { id firstName lastName emailAddress phoneNumber createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `customer?` (an object with `id` (a string), `firstName` (a string), `lastName` (a string), `emailAddress` (a string), `phoneNumber?` (a string), `createdAt` (a string), `updatedAt` (a string))).
