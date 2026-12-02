# Shopify

Generated from [`src/catalogue/shopify.ts`](../../src/catalogue/shopify.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `shopify`, imported from `0-integrations/catalogue/shopify`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://shopify.dev/docs/api/admin-graphql
- Base URL: `https://{shop}.myshopify.com/admin/api/2026-10/graphql.json`

## Sign-in

### OAuth 2

The person consents at `https://{shop}.myshopify.com/admin/oauth/authorize`; the code is exchanged at `https://{shop}.myshopify.com/admin/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `shop` | Shop | the person |  |  | The name before .myshopify.com in your store's admin address: acme for acme.myshopify.com. |

Before consenting, the person reads: “Shopify approves a public app before merchants can install it, and reviews its use of protected customer data: orders and customers need that approval, and customers' names, emails, phones and addresses need it for those fields too. The grant reads the shop's products, variants, collections and product feedback; its orders of the last 60 days with their transactions and fulfillments, its abandoned checkouts and its carrier services; and its customers with their names, emails, phones and addresses, its customer segments and, on B2B, its companies.”

- Scopes asked: `read_products`, `read_orders`, `read_customers`.
- Refresh: a grant with a refresh token is refreshed at `https://{shop}.myshopify.com/admin/oauth/access_token`.
- Revoke: none declared.

```ts
import { shopify } from '0-integrations/catalogue/shopify';

// In integrations({ ... }):
entries: [shopify],
oauth: { shopify: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/shopify; the person starts with a form posted to https://app.example.com/api/integrations/connect/shopify.
const api = await app.open(shopify, connectionId, owner);
const answer = await api?.products.list({ first: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `shop` | Shop | the person |  |  | The name before .myshopify.com in your store's admin address: acme for acme.myshopify.com. |
| `accessToken` | Admin API access token | the person, secret |  |  | Only an existing app created in your store's admin: new ones can no longer be created. Find it under Settings, Apps and sales channels, Develop apps, your app, then the Admin API access token card (it is shown once). Give the app the read_products, read_orders and read_customers scopes; the token can do all its scopes allow, writes included. It does not expire: uninstalling the app ends it. Whether it reads customers' names, addresses, phones and emails varies by your Shopify plan. |

```ts
import { shopify } from '0-integrations/catalogue/shopify';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(shopify, 'key')],

// The person's form posts { secret: { accessToken }, values: { shop } } to https://app.example.com/api/integrations/connect/shopify.
const api = await app.open(shopify, connectionId, owner);
const answer = await api?.products.list({ first: … });
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/products)

```graphql
query Products($first: Int!, $after: String) { products(first: $first, after: $after) { nodes { id title status updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many records a page holds, at most 250. |

Returns an object with `data` (an object with `products` (an object with `nodes` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `updatedAt?` (a string)), `pageInfo` (an object with `hasNextPage?` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.products.nodes`.

### `products.get`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/product)

```graphql
query Product($id: ID!) { product(id: $id) { id title status updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The global ID, as gid://shopify/<type>/<number>. |

Returns an object with `data` (an object with `product?` (an object with `id` (a string), `title?` (a string), `status?` (a string), `updatedAt?` (a string))).

### `orders.list`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/orders)

```graphql
query Orders($first: Int!, $after: String) { orders(first: $first, after: $after) { nodes { id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many records a page holds, at most 250. |

Returns an object with `data` (an object with `orders` (an object with `nodes` (a list, each an object with `id` (a string), `name?` (a string), `createdAt?` (a string), `updatedAt?` (a string), `displayFinancialStatus?` (a string), `displayFulfillmentStatus?` (a string), `totalPriceSet?` (an object with `shopMoney?` (an object with `amount?` (a string), `currencyCode?` (a string))), `customer?` (an object with `id` (a string))), `pageInfo` (an object with `hasNextPage?` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.orders.nodes`.

### `orders.get`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/order)

```graphql
query Order($id: ID!) { order(id: $id) { id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The global ID, as gid://shopify/<type>/<number>. |

Returns an object with `data` (an object with `order?` (an object with `id` (a string), `name?` (a string), `createdAt?` (a string), `updatedAt?` (a string), `displayFinancialStatus?` (a string), `displayFulfillmentStatus?` (a string), `totalPriceSet?` (an object with `shopMoney?` (an object with `amount?` (a string), `currencyCode?` (a string))), `customer?` (an object with `id` (a string)))).

### `customers.list`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/customers)

```graphql
query Customers($first: Int!, $after: String) { customers(first: $first, after: $after) { nodes { id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | How many records a page holds, at most 250. |

Returns an object with `data` (an object with `customers` (an object with `nodes` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `defaultEmailAddress?` (an object with `emailAddress?` (a string)), `defaultPhoneNumber?` (an object with `phoneNumber?` (a string)), `defaultAddress?` (an object with `address1?` (a string), `city?` (a string), `country?` (a string), `zip?` (a string)), `createdAt?` (a string), `updatedAt?` (a string)), `pageInfo` (an object with `hasNextPage?` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.customers.nodes`.

### `customers.get`

GraphQL, `POST` to the base · [docs](https://shopify.dev/docs/api/admin-graphql/latest/queries/customer)

```graphql
query Customer($id: ID!) { customer(id: $id) { id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes | The global ID, as gid://shopify/<type>/<number>. |

Returns an object with `data` (an object with `customer?` (an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `defaultEmailAddress?` (an object with `emailAddress?` (a string)), `defaultPhoneNumber?` (an object with `phoneNumber?` (a string)), `defaultAddress?` (an object with `address1?` (a string), `city?` (a string), `country?` (a string), `zip?` (a string)), `createdAt?` (a string), `updatedAt?` (a string))).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-shopify-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/shopify` once `webhooks: { secrets: { shopify: secret } }` holds the secret.
