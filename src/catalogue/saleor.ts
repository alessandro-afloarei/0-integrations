import { defineProvider } from '../catalogue.js';

/** Saleor (GraphQL): a local app's token, sent as Bearer; reads only, each a query. Its API ends in `/graphql/`. Orders
 * also carry `userEmail`, `billingAddress`, `shippingAddress`, `customerNote` and `redirectUrl`; customers `avatar` and
 * `addresses`; warehouses `email` and `address`: none declared. Not declared: an installed app's token, which Saleor
 * POSTs to the app, and webhooks (RS256 JWS, or a deprecated HMAC). https://docs.saleor.io/developer/permissions */
const ref = 'https://docs.saleor.io/api-reference';
const first = { first: { in: 'variables', type: 'integer', required: true,
  description: 'How many a page holds, at most 100; `hasNextPage` is calculated only with `first`.' } } as const;
const id = { id: { in: 'variables', type: 'string', required: true } } as const;
const channel = { channel: { in: 'variables', type: 'string',
  description: 'The slug of the channel whose data is returned; Saleor says only a staff user may leave it out.' } } as const;
const pageInfo = { hasNextPage: 'boolean', 'endCursor?': 'string' } as const;
const money = { amount: 'number', currency: 'string' } as const;
const productFields = 'id name slug created updatedAt';
const product = { id: 'string', name: 'string', slug: 'string', created: 'string', updatedAt: 'string' } as const;
// `user` is the buyer's account, its id alone; `total.gross` the total with taxes.
const orderFields = 'id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity }';
const order = { id: 'string', number: 'string', status: 'string', created: 'string', updatedAt: 'string', total: { gross: money },
  'user?': { id: 'string' }, lines: [{ id: 'string', 'productSku?': 'string', quantity: 'integer' }] } as const;
const customerFields = 'id email firstName lastName isActive dateJoined updatedAt '
  + 'defaultBillingAddress { phone streetAddress1 city postalCode country { code } }';
const customer = { id: 'string', email: 'string', firstName: 'string', lastName: 'string', isActive: 'boolean', dateJoined: 'string',
  updatedAt: 'string', 'defaultBillingAddress?': { 'phone?': 'string', streetAddress1: 'string', city: 'string', postalCode: 'string',
    country: { code: 'string' } } } as const;
const connection = (name: string) => ({ kind: 'cursor', next: `data.${name}.pageInfo.endCursor`,
  more: `data.${name}.pageInfo.hasNextPage`, send: { variables: 'after' } }) as const;

export const saleor = defineProvider({
  id: 'saleor', name: 'Saleor', docs: 'https://docs.saleor.io/api-usage/authentication',
  categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Saleor API host',
    help: 'The host of your Saleor API URL, the address that ends in /graphql/, without https:// and without /graphql/ (a Saleor Cloud environment\'s API URL is in its details: example.saleor.cloud), and its port if it is not 443 (shop.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'accessToken', title: 'App token', secret: true,
    help: 'The token of a local app (Extensions, then Add Extension, then Provide details manually) with the MANAGE_ORDERS permission alone. It is the one permission orders require, and it also reads customers, warehouses and unpublished products. Saleor describes it as "Create, view and manage all orders data. Update order metadata." It also reads every payment and transaction, a card\'s first and last digits and its expiry among them. It creates, updates, confirms, fulfils, cancels, returns and refunds orders; a fulfilment can email the customer. It captures, voids and refunds payments, and marks orders paid. It changes an order\'s lines, discounts, notes, shipping, fulfilments and metadata. It creates, updates and deletes invoices, and sends them to the customer. It creates, completes and deletes draft orders. It changes the store\'s order settings across all channels.' }],
  auth: [{ kind: 'key' }],
  // A Saleor Cloud sandbox answers 429 past its limit, which "resets every 60 seconds"; production environments and
  // on-premise deployments have "no rate limiting in place", though Saleor Cloud may throttle harmful traffic to a
  // production environment: https://docs.saleor.io/api-usage/usage-limits
  http: { baseUrl: 'https://{host}/graphql/', host: '*', retry: { defaultWaitMs: 60000 } },
  // `app` with no id is the authenticated app: https://docs.saleor.io/api-reference/apps/queries/app
  identify: { request: { graphql: 'query App { app { id name } }' }, id: 'data.app.id', name: 'data.app.name' },
  // A permission error comes back with `data` and `errors`, coded `PermissionDenied` at `extensions.exception.code`:
  // https://docs.saleor.io/api-usage/error-handling
  errors: { detail: 'errors.0.extensions.exception.code', failed: { path: 'errors.0' },
    rules: [{ when: { detail: 'PermissionDenied' }, code: 'rejected' }] },
  // Relay connections: https://docs.saleor.io/api-usage/pagination
  paging: { products: connection('products'), orders: connection('orders'), customers: connection('customers'),
    warehouses: connection('warehouses') },
  operations: {
    'products.list': { docs: `${ref}/products/queries/products`, kind: 'read', paging: 'products', records: 'data.products.edges',
      graphql: 'query Products($first: Int!, $after: String, $channel: String) { products(first: $first, after: $after, channel: $channel) { edges { node { id name slug created updatedAt } } pageInfo { hasNextPage endCursor } } }',
      params: { ...first, ...channel }, result: { data: { products: { edges: [{ node: product }], pageInfo } } } },
    'products.get': { docs: `${ref}/products/queries/product`, kind: 'read',
      graphql: `query Product($id: ID!, $channel: String) { product(id: $id, channel: $channel) { ${productFields} } }`,
      params: { ...id, ...channel }, result: { data: { 'product?': product } } },
    'orders.list': { docs: `${ref}/orders/queries/orders`, kind: 'read', paging: 'orders', records: 'data.orders.edges',
      graphql: `query Orders($first: Int!, $after: String) { orders(first: $first, after: $after) { edges { node { ${orderFields} } } pageInfo { hasNextPage endCursor } } }`,
      params: first, result: { data: { orders: { edges: [{ node: order }], pageInfo } } } },
    'orders.get': { docs: `${ref}/orders/queries/order`, kind: 'read',
      graphql: `query Order($id: ID!) { order(id: $id) { ${orderFields} } }`, params: id, result: { data: { 'order?': order } } },
    // It returns personal data: Saleor's customers (users), read with MANAGE_ORDERS (or MANAGE_USERS).
    'customers.list': { docs: `${ref}/users/queries/customers`, kind: 'read', paging: 'customers', records: 'data.customers.edges',
      graphql: `query Customers($first: Int!, $after: String) { customers(first: $first, after: $after) { edges { node { ${customerFields} } } pageInfo { hasNextPage endCursor } } }`,
      params: first, result: { data: { customers: { edges: [{ node: customer }], pageInfo } } } },
    // It returns personal data: a Saleor user, read with MANAGE_ORDERS (or MANAGE_USERS or MANAGE_STAFF).
    'customers.get': { docs: `${ref}/users/queries/user`, kind: 'read',
      graphql: `query Customer($id: ID!) { user(id: $id) { ${customerFields} } }`, params: id, result: { data: { 'user?': customer } } },
    'warehouses.list': { docs: `${ref}/products/queries/warehouses`, kind: 'read', paging: 'warehouses', records: 'data.warehouses.edges',
      graphql: 'query Warehouses($first: Int!, $after: String) { warehouses(first: $first, after: $after) { edges { node { id name slug } } pageInfo { hasNextPage endCursor } } }',
      params: first, result: { data: { warehouses: { edges: [{ node: { id: 'string', name: 'string', slug: 'string' } }], pageInfo } } } },
  },
});
