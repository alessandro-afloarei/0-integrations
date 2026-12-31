import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://docs.saleor.io/api-reference';
const first = { first: { in: 'variables', type: 'integer', required: true, description: 'How many a page holds, at most 100; `hasNextPage` is calculated only with `first`.' } } as const;
// `filter` rather than its successor `where`, whose order and customer types Saleor has only from 3.22 on.
const filter = { filter: { in: 'variables', type: 'unknown', description: 'The list\'s own filter input, as { "updatedAt": { "gte": "2026-01-01T00:00:00Z" } }.' } } as const;
const since = { since: { param: 'filter', value: { updatedAt: { gte: '{since}' } } } } as const;
const id = { id: { in: 'variables', type: 'string', required: true } } as const;
const channel = { channel: { in: 'variables', type: 'string', description: 'The slug of the channel whose data is returned; Saleor says only a staff user may leave it out.' } } as const;
const pageInfo = { hasNextPage: 'boolean', 'endCursor?': 'string' } as const;
const money = { amount: 'number', currency: 'string' } as const;
const productFields = 'id name slug created updatedAt';
const product = { id: 'string', name: 'string', slug: 'string', created: 'string', updatedAt: 'string' } as const;
const orderFields = 'id number status created updatedAt total { gross { amount currency } } user { id } lines { id productSku quantity }';
const order = { id: 'string', number: 'string', status: 'string', created: 'string', updatedAt: 'string', total: { gross: money }, 'user?': { id: 'string' }, lines: [{ id: 'string', 'productSku?': 'string', quantity: 'integer' }] } as const;
const customerFields = 'id email firstName lastName isActive dateJoined updatedAt '
    + 'defaultBillingAddress { phone streetAddress1 city postalCode country { code } }';
const customer = { id: 'string', email: 'string', firstName: 'string', lastName: 'string', isActive: 'boolean', dateJoined: 'string', updatedAt: 'string', 'defaultBillingAddress?': { 'phone?': 'string', streetAddress1: 'string', city: 'string', postalCode: 'string', country: { code: 'string' } } } as const;
const connection = (name: string) => ({ kind: 'cursor', next: `data.${name}.pageInfo.endCursor`,
    more: `data.${name}.pageInfo.hasNextPage`, send: { variables: 'after' } }) as const;
export const saleor = defineProvider({
  id: 'saleor', name: 'Saleor', docs: 'https://docs.saleor.io/api-usage/authentication', categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Saleor API host', help: 'The host of your Saleor API URL, the address that ends in /graphql/, without https:// and without /graphql/ (a Saleor Cloud environment\'s API URL is in its details: example.saleor.cloud), and its port if it is not 443 (shop.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' }, { name: 'accessToken', title: 'App token', secret: true, help: 'The token of a local app (Extensions, then Add Extension, then Provide details manually) with the MANAGE_ORDERS permission alone. It is the one permission orders require, and it also reads customers, warehouses and unpublished products. Saleor describes it as "Create, view and manage all orders data. Update order metadata." It also reads every payment and transaction, a card\'s first and last digits and its expiry among them. It creates, updates, confirms, fulfils, cancels, returns and refunds orders; a fulfilment can email the customer. It captures, voids and refunds payments, and marks orders paid. It changes an order\'s lines, discounts, notes, shipping, fulfilments and metadata. It creates, updates and deletes invoices, and sends them to the customer. It creates, completes and deletes draft orders. It changes the store\'s order settings across all channels.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{host}/graphql/', host: '*', retry: { defaultWaitMs: 60000 } },
  identify: { request: { graphql: 'query App { app { id name } }' }, id: 'data.app.id', name: 'data.app.name' },
  errors: { detail: 'errors.0.extensions.exception.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'PermissionDenied' }, code: 'rejected' }] },
  paging: { products: connection('products'), orders: connection('orders'), customers: connection('customers'), warehouses: connection('warehouses') },
  webhook: { kind: 'jwt', header: 'saleor-signature', algorithm: 'rs256', detached: 'raw', keyId: true },
  operations: {
    'products.list': { docs: `${ref}/products/queries/products`, kind: 'read', paging: 'products', records: 'data.products.edges', graphql: 'query Products($first: Int!, $after: String, $channel: String, $filter: ProductFilterInput) { products(first: $first, after: $after, channel: $channel, filter: $filter) { edges { node { id name slug created updatedAt } } pageInfo { hasNextPage endCursor } } }', params: { ...first, ...channel, ...filter }, ...since, result: { data: { products: { edges: [{ node: product }], pageInfo } } } },
    'products.get': { docs: `${ref}/products/queries/product`, kind: 'read', graphql: `query Product($id: ID!, $channel: String) { product(id: $id, channel: $channel) { ${productFields} } }`, params: { ...id, ...channel }, result: { data: { 'product?': product } } },
    'orders.list': { docs: `${ref}/orders/queries/orders`, kind: 'read', paging: 'orders', records: 'data.orders.edges', graphql: `query Orders($first: Int!, $after: String, $filter: OrderFilterInput) { orders(first: $first, after: $after, filter: $filter) { edges { node { ${orderFields} } } pageInfo { hasNextPage endCursor } } }`, params: { ...first, ...filter }, ...since, result: { data: { orders: { edges: [{ node: order }], pageInfo } } } },
    'orders.get': { docs: `${ref}/orders/queries/order`, kind: 'read', graphql: `query Order($id: ID!) { order(id: $id) { ${orderFields} } }`, params: id, result: { data: { 'order?': order } } },
    'customers.list': { docs: `${ref}/users/queries/customers`, kind: 'read', paging: 'customers', records: 'data.customers.edges', graphql: `query Customers($first: Int!, $after: String, $filter: CustomerFilterInput) { customers(first: $first, after: $after, filter: $filter) { edges { node { ${customerFields} } } pageInfo { hasNextPage endCursor } } }`, params: { ...first, ...filter }, ...since, result: { data: { customers: { edges: [{ node: customer }], pageInfo } } } },
    'customers.get': { docs: `${ref}/users/queries/user`, kind: 'read', graphql: `query Customer($id: ID!) { user(id: $id) { ${customerFields} } }`, params: id, result: { data: { 'user?': customer } } },
    'warehouses.list': { docs: `${ref}/products/queries/warehouses`, kind: 'read', paging: 'warehouses', records: 'data.warehouses.edges', graphql: 'query Warehouses($first: Int!, $after: String) { warehouses(first: $first, after: $after) { edges { node { id name slug } } pageInfo { hasNextPage endCursor } } }', params: first, result: { data: { warehouses: { edges: [{ node: { id: 'string', name: 'string', slug: 'string' } }], pageInfo } } } },
  },
});
