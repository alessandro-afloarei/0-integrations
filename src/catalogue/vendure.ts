import { defineProvider } from '../catalogue.js';

/** Vendure, a store on the merchant's own server: an Admin API key (Vendure 3.6.0 and later), its roles' permissions;
 * no read names the store: a connection has no account id. Orders also carry `shippingAddress`, `billingAddress`,
 * `payments` and `fulfillments`; the entry declares none of them. A failure is the `errors` array of a 200:
 * https://docs.vendure.io/current/framework/developer-guide/error-handling */
const product = 'id name slug enabled createdAt updatedAt';
const productShape = { id: 'string', name: 'string', slug: 'string', enabled: 'boolean', createdAt: 'string', updatedAt: 'string' } as const;
const order = 'id code state orderPlacedAt updatedAt totalWithTax currencyCode customer { id }';
const orderShape = { id: 'string', code: 'string', state: 'string', 'orderPlacedAt?': 'string', updatedAt: 'string', totalWithTax: 'number',
  currencyCode: 'string', 'customer?': { id: 'string' } } as const;
const customer = 'id firstName lastName emailAddress phoneNumber createdAt updatedAt';
const customerShape = { id: 'string', firstName: 'string', lastName: 'string', emailAddress: 'string', 'phoneNumber?': 'string',
  createdAt: 'string', updatedAt: 'string' } as const;
const take = { take: { in: 'variables', type: 'integer', description: 'How many records a page holds, at most the server\'s adminListQueryLimit (1000 by default).' } } as const;
const id = { id: { in: 'variables', type: 'string', required: true } } as const;
const list = (name: string) => ({ kind: 'offset', send: { variables: 'skip' }, list: `data.${name}.items`, total: { entries: `data.${name}.totalItems` } }) as const;
const ref = 'https://docs.vendure.io/current/framework/reference/graphql-api/admin/queries';

export const vendure = defineProvider({
  id: 'vendure', name: 'Vendure', docs: 'https://docs.vendure.io/current/framework/developer-guide/api-keys',
  categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Vendure server',
    help: 'The host name of your Vendure server, with its port when it is not 443 (shop.example.com, shop.example.com:3000), without https://. Its Admin API must be at /admin-api, the default path. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key from Settings > API Keys in the Vendure dashboard, on Vendure 3.6.0 or later with \'api-key\' in authOptions.tokenMethod (a server without it ignores the key) and the default vendure-api-key header. Give it a role with only the ReadCatalog, ReadOrder and ReadCustomer permissions: a key does everything its roles allow. Those three read products, variants, collections, facets and assets; orders with their payments, refunds and fulfilments; and customers and customer groups, with customers\' names, emails, phone numbers and addresses.' },
  { name: 'channelToken', title: 'Channel token', optional: true,
    help: 'Only for a key made in a channel other than the default one: that channel\'s token. Leave it blank to read the default channel, which contains every entity.' }],
  auth: [{ kind: 'key', send: { header: 'vendure-api-key' } }],
  // `vendure-token` names the channel a call reads: https://docs.vendure.io/current/framework/core-concepts/channels
  http: { baseUrl: 'https://{host}/admin-api', host: '*', headers: { 'content-type': 'application/json', 'vendure-token': '{channelToken}' } },
  // No query names the store: a one-product page checks the key, as the help asks ReadCatalog.
  identify: { request: { graphql: 'query Check { products(options: { take: 1 }) { totalItems } }' } },
  // A missing permission or a bad key answers FORBIDDEN in `extensions.code`.
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'FORBIDDEN' }, code: 'rejected' }] },
  // `skip` "Skips the first n results, for use in pagination"; `totalItems` counts them all.
  paging: { products: list('products'), orders: list('orders'), customers: list('customers') },
  operations: {
    'products.list': { docs: `${ref}#products`, kind: 'read', paging: 'products', records: 'data.products.items',
      graphql: `query Products($skip: Int, $take: Int) { products(options: { skip: $skip, take: $take }) { items { ${product} } totalItems } }`,
      params: take, result: { data: { products: { items: [productShape] } } } },
    'products.get': { docs: `${ref}#product`, kind: 'read', graphql: `query Product($id: ID!) { product(id: $id) { ${product} } }`,
      params: id, result: { data: { 'product?': productShape } } },
    'orders.list': { docs: `${ref}#orders`, kind: 'read', paging: 'orders', records: 'data.orders.items',
      graphql: `query Orders($skip: Int, $take: Int) { orders(options: { skip: $skip, take: $take }) { items { ${order} } totalItems } }`,
      params: take, result: { data: { orders: { items: [orderShape] } } } },
    'orders.get': { docs: `${ref}#order`, kind: 'read', graphql: `query Order($id: ID!) { order(id: $id) { ${order} } }`,
      params: id, result: { data: { 'order?': orderShape } } },
    // Customers: returns personal data (names, emails, phone numbers), read with the key's ReadCustomer permission.
    'customers.list': { docs: `${ref}#customers`, kind: 'read', paging: 'customers', records: 'data.customers.items',
      graphql: `query Customers($skip: Int, $take: Int) { customers(options: { skip: $skip, take: $take }) { items { ${customer} } totalItems } }`,
      params: take, result: { data: { customers: { items: [customerShape] } } } },
    // Customer: returns personal data (a name, an email, a phone number), read with the key's ReadCustomer permission.
    'customers.get': { docs: `${ref}#customer`, kind: 'read', graphql: `query Customer($id: ID!) { customer(id: $id) { ${customer} } }`,
      params: id, result: { data: { 'customer?': customerShape } } },
  },
});
