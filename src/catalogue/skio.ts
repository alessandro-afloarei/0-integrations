import { defineProvider } from '../catalogue.js';

/** Skio, subscriptions for a Shopify store: an API token, which reaches the whole store; no read names the store
 * without its Skio ID, so a connection has no account id. Customers also carry `qaToken`, orders `clientIp` and
 * `shippingAddressId` (addresses hold `doorCode`); the entry declares none of them. A failure is the `errors` array of
 * a 200, its code at `extensions.code`; a query nests 4 levels at most: https://code.skio.com/ */
const subscription = 'id status storefrontUserId currencyCode nextBillingDate cancelledAt createdAt updatedAt';
const subscriptionShape = { id: 'string', status: 'string', storefrontUserId: 'string', currencyCode: 'string',
  'nextBillingDate?': 'string', 'cancelledAt?': 'string', createdAt: 'string', updatedAt: 'string' } as const;
const order = 'id name platformNumber storefrontUserId currencyCode processedAt cancelledAt createdAt';
const orderShape = { id: 'string', 'name?': 'string', platformNumber: 'string', storefrontUserId: 'string', 'currencyCode?': 'string',
  'processedAt?': 'string', 'cancelledAt?': 'string', createdAt: 'string' } as const;
const user = 'id email firstName lastName phoneNumber platformId createdAt updatedAt';
const userShape = { id: 'string', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'phoneNumber?': 'string',
  'platformId?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const product = 'id title status slug platformId createdAt updatedAt';
const productShape = { id: 'string', 'title?': 'string', 'status?': 'string', 'slug?': 'string', 'platformId?': 'string',
  'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const limit = { limit: { in: 'variables', type: 'integer', description: 'How many records a page holds.' } } as const;
const id = { id: { in: 'variables', type: 'string', required: true, description: 'The record\'s Skio ID, a UUID.' } } as const;
// Pages are read by `offset`, ordered by `id` so that rows neither repeat nor go missing between pages.
const page = (name: string) => ({ kind: 'offset', send: { variables: 'offset' }, list: `data.${name}` }) as const;
const ref = 'https://code.skio.com/';

export const skio = defineProvider({
  id: 'skio', name: 'Skio', docs: ref,
  categories: ['ecommerce'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'A token from API in the Skio dashboard\'s left navigation. Skio\'s tokens have no permissions to narrow: this one reads and changes everything in the store, including customers\' contact details and addresses, subscriptions, orders, products and the store\'s settings. It can bill, skip, pause and cancel subscriptions, change their payment methods, shipping addresses and prices, and make one-click login links into customers\' portals. A revoked token can keep working for up to 10 minutes.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'API {token}' } }],
  http: { baseUrl: 'https://graphql.skio.com/v1/graphql', headers: { 'content-type': 'application/json' } },
  // No query names the store without its Skio ID: the page's own one-subscription request checks the token.
  identify: { request: { graphql: 'query Check { Subscriptions(limit: 1) { id } }' } },
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'access-denied' }, code: 'rejected' }] },
  paging: { subscriptions: page('Subscriptions'), orders: page('Orders'), customers: page('StorefrontUsers'), products: page('Products') },
  operations: {
    'subscriptions.list': { docs: ref, kind: 'read', paging: 'subscriptions', records: 'data.Subscriptions', params: limit,
      graphql: `query Subscriptions($limit: Int, $offset: Int) { Subscriptions(limit: $limit, offset: $offset, order_by: {id: asc}) { ${subscription} } }`,
      result: { data: { Subscriptions: [subscriptionShape] } } },
    'subscriptions.get': { docs: ref, kind: 'read', params: id,
      graphql: `query Subscription($id: uuid!) { SubscriptionByPk(id: $id) { ${subscription} } }`,
      result: { data: { 'SubscriptionByPk?': subscriptionShape } } },
    'orders.list': { docs: ref, kind: 'read', paging: 'orders', records: 'data.Orders', params: limit,
      graphql: `query Orders($limit: Int, $offset: Int) { Orders(limit: $limit, offset: $offset, order_by: {id: asc}) { ${order} } }`,
      result: { data: { Orders: [orderShape] } } },
    'orders.get': { docs: ref, kind: 'read', params: id, graphql: `query Order($id: uuid!) { OrderByPk(id: $id) { ${order} } }`,
      result: { data: { 'OrderByPk?': orderShape } } },
    // StorefrontUsers (Skio's customers): returns personal data (emails, names, phone numbers); the token reads them
    // all.
    'customers.list': { docs: ref, kind: 'read', paging: 'customers', records: 'data.StorefrontUsers', params: limit,
      graphql: `query Customers($limit: Int, $offset: Int) { StorefrontUsers(limit: $limit, offset: $offset, order_by: {id: asc}) { ${user} } }`,
      result: { data: { StorefrontUsers: [userShape] } } },
    'products.list': { docs: ref, kind: 'read', paging: 'products', records: 'data.Products', params: limit,
      graphql: `query Products($limit: Int, $offset: Int) { Products(limit: $limit, offset: $offset, order_by: {id: asc}) { ${product} } }`,
      result: { data: { Products: [productShape] } } },
    'products.get': { docs: ref, kind: 'read', params: id, graphql: `query Product($id: uuid!) { ProductByPk(id: $id) { ${product} } }`,
      result: { data: { 'ProductByPk?': productShape } } },
  },
});
