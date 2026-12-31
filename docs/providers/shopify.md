# Shopify

Generated from [`src/catalogue/shopify.ts`](../../src/catalogue/shopify.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://shopify.dev/docs/api/admin-graphql>
- Import: `import { shopify } from '0-integrations/catalogue/shopify'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{shop}.myshopify.com/admin/api/2026-10/graphql.json`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.shopify` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{shop}.myshopify.com/admin/oauth/authorize`; the code is exchanged at `https://{shop}.myshopify.com/admin/oauth/access_token`; the access token is sent in the `x-shopify-access-token` header.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `shop` | Shop | the user | The name before .myshopify.com in your store's admin address: acme for acme.myshopify.com. |

Before consenting, the user reads: “Shopify approves a public app before merchants can install it, and reviews its use of protected customer data: orders and customers need that approval, and customers' names, emails, phones and addresses need it for those fields too. The grant reads the shop's products, variants, collections and product feedback; its orders of the last 60 days with their transactions and fulfillments, its abandoned checkouts and its carrier services; and its customers with their names, emails, phones and addresses, its customer segments and, on B2B, its companies.”

- Redirect URI: `<baseUrl>/callback/shopify`.
- Scopes: `read_products`, `read_orders`, `read_customers`.
- Optional scope sets (`withScopes`): `inventory` (`read_locations`, `read_inventory`).
- Refresh: `https://{shop}.myshopify.com/admin/oauth/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(shopify, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-shopify-access-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `shop` | Shop | the user | The name before .myshopify.com in your store's admin address: acme for acme.myshopify.com. |
| `accessToken` | Admin API access token | the user, secret | Only an existing app created in your store's admin: new ones can no longer be created. Find it under Settings, Apps and sales channels, Develop apps, your app, then the Admin API access token card (it is shown once). Give the app the read\_products, read\_orders and read\_customers scopes; the token can do all its scopes allow, writes included. It does not expire: uninstalling the app ends it. Whether it reads customers' names, addresses, phones and emails varies by your Shopify plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/products>)

```graphql
query Products($first: Int!, $after: String, $query: String) { products(first: $first, after: $after, query: $query) { nodes { id title status updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many records a page holds, at most 250. |
| `query` | variables | `string` | no | A search in Shopify's search syntax, as `updated_at:>='2026-01-01T00:00:00Z'`. |

Yields `{ id: string; title?: string; status?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `query`, sent as `updated_at:>='{since}'`.

### `api.products.get(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/product>)

```graphql
query Product($id: ID!) { product(id: $id) { id title status updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The global ID, as gid://shopify/\<type\>/\<number\>. |

Returns `{ data: { product?: { id: string; title?: string; status?: string; updatedAt?: string } } }`.

### `api.orders.list(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/orders>)

```graphql
query Orders($first: Int!, $after: String, $query: String) { orders(first: $first, after: $after, query: $query) { nodes { id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many records a page holds, at most 250. |
| `query` | variables | `string` | no | A search in Shopify's search syntax, as `updated_at:>='2026-01-01T00:00:00Z'`. |

Yields `{ id: string; name?: string; createdAt?: string; updatedAt?: string; displayFinancialStatus?: string; displayFulfillmentStatus?: string; totalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } }; customer?: { id: string } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `query`, sent as `updated_at:>='{since}'`.

### `api.orders.get(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/order>)

```graphql
query Order($id: ID!) { order(id: $id) { id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The global ID, as gid://shopify/\<type\>/\<number\>. |

Returns `{ data: { order?: { id: string; name?: string; createdAt?: string; updatedAt?: string; displayFinancialStatus?: string; displayFulfillmentStatus?: string; totalPriceSet?: { shopMoney?: { amount?: string; currencyCode?: string } }; customer?: { id: string } } } }`.

### `api.customers.list(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/customers>)

```graphql
query Customers($first: Int!, $after: String, $query: String) { customers(first: $first, after: $after, query: $query) { nodes { id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | `integer` | yes | How many records a page holds, at most 250. |
| `query` | variables | `string` | no | A search in Shopify's search syntax, as `updated_at:>='2026-01-01T00:00:00Z'`. |

Yields `{ id: string; firstName?: string; lastName?: string; defaultEmailAddress?: { emailAddress?: string }; defaultPhoneNumber?: { phoneNumber?: string }; defaultAddress?: { address1?: string; city?: string; country?: string; zip?: string }; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `query`, sent as `updated_at:>='{since}'`.

### `api.customers.get(…)`

GraphQL (`POST` to base) · [docs](<https://shopify.dev/docs/api/admin-graphql/latest/queries/customer>)

```graphql
query Customer($id: ID!) { customer(id: $id) { id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | `string` | yes | The global ID, as gid://shopify/\<type\>/\<number\>. |

Returns `{ data: { customer?: { id: string; firstName?: string; lastName?: string; defaultEmailAddress?: { emailAddress?: string }; defaultPhoneNumber?: { phoneNumber?: string }; defaultAddress?: { address1?: string; city?: string; country?: string; zip?: string }; createdAt?: string; updatedAt?: string } } }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-shopify-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/shopify`.
