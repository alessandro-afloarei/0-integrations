import { defineProvider } from '../catalogue-helpers.js';
const product = { id: 'string', 'title?': 'string', 'status?': 'string', 'updatedAt?': 'string' } as const;
const order = { id: 'string', 'name?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string', 'displayFinancialStatus?': 'string', 'displayFulfillmentStatus?': 'string', 'totalPriceSet?': { 'shopMoney?': { 'amount?': 'string', 'currencyCode?': 'string' } }, 'customer?': { id: 'string' } } as const;
const customer = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'defaultEmailAddress?': { 'emailAddress?': 'string' }, 'defaultPhoneNumber?': { 'phoneNumber?': 'string' }, 'defaultAddress?': { 'address1?': 'string', 'city?': 'string', 'country?': 'string', 'zip?': 'string' }, 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const productFields = 'id title status updatedAt';
const orderFields = 'id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id }';
const customerFields = 'id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt';
const pageInfo = { 'hasNextPage?': 'boolean', 'endCursor?': 'string' } as const;
const first = { first: { in: 'variables', type: 'integer', required: true, description: 'How many records a page holds, at most 250.' } } as const;
const listed = { params: { ...first, query: { in: 'variables', type: 'string', description: 'A search in Shopify\'s search syntax, as `updated_at:>=\'2026-01-01T00:00:00Z\'`.' } },
  since: { param: 'query', value: "updated_at:>='{since}'" } } as const;
const id = { id: { in: 'variables', type: 'string', required: true, description: 'The global ID, as gid://shopify/<type>/<number>.' } } as const;
const shop = { name: 'shop', title: 'Shop', help: 'The name before .myshopify.com in your store\'s admin address: acme for acme.myshopify.com.' } as const;
const ref = 'https://shopify.dev/docs/api/admin-graphql/latest/queries';
const cursor = (connection: string) => ({ kind: 'cursor', next: `data.${connection}.pageInfo.endCursor`, more: `data.${connection}.pageInfo.hasNextPage`,
    send: { variables: 'after' } } as const);
export const shopify = defineProvider({
  id: 'shopify', name: 'Shopify', docs: 'https://shopify.dev/docs/api/admin-graphql', categories: ['ecommerce'],
  fields: [shop],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{shop}.myshopify.com/admin/oauth/authorize', tokenUrl: 'https://{shop}.myshopify.com/admin/oauth/access_token', scopeSeparator: ',', exchangeParams: { expiring: '1' }, send: { header: 'x-shopify-access-token' }, help: 'Shopify approves a public app before merchants can install it, and reviews its use of protected customer data: orders and customers need that approval, and customers\' names, emails, phones and addresses need it for those fields too. The grant reads the shop\'s products, variants, collections and product feedback; its orders of the last 60 days with their transactions and fulfillments, its abandoned checkouts and its carrier services; and its customers with their names, emails, phones and addresses, its customer segments and, on B2B, its companies.' }, { kind: 'key', fields: [shop, { name: 'accessToken', title: 'Admin API access token', secret: true, help: 'Only an existing app created in your store\'s admin: new ones can no longer be created. Find it under Settings, Apps and sales channels, Develop apps, your app, then the Admin API access token card (it is shown once). Give the app the read_products, read_orders and read_customers scopes; the token can do all its scopes allow, writes included. It does not expire: uninstalling the app ends it. Whether it reads customers\' names, addresses, phones and emails varies by your Shopify plan.' }], send: { header: 'x-shopify-access-token' } }],
  scopes: { default: ['read_products', 'read_orders', 'read_customers'], sets: { inventory: ['read_locations', 'read_inventory'] } },
  http: { baseUrl: 'https://{shop}.myshopify.com/admin/api/2026-10/graphql.json', host: '*.myshopify.com' },
  identify: { request: { graphql: 'query Shop { shop { id name } }' }, id: 'data.shop.id', name: 'data.shop.name' },
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'THROTTLED' }, code: 'rate_limited' }] },
  paging: { products: cursor('products'), orders: cursor('orders'), customers: cursor('customers') },
  webhook: { kind: 'hmac', header: 'x-shopify-hmac-sha256', encoding: 'base64' },
  operations: {
    'products.list': { docs: `${ref}/products`, kind: 'read', paging: 'products', records: 'data.products.nodes', graphql: `query Products($first: Int!, $after: String, $query: String) { products(first: $first, after: $after, query: $query) { nodes { ${productFields} } pageInfo { hasNextPage endCursor } } }`, ...listed, result: { data: { products: { nodes: [product], pageInfo } } } },
    'products.get': { docs: `${ref}/product`, kind: 'read', graphql: `query Product($id: ID!) { product(id: $id) { ${productFields} } }`, params: id, result: { data: { 'product?': product } } },
    'orders.list': { docs: `${ref}/orders`, kind: 'read', paging: 'orders', records: 'data.orders.nodes', graphql: `query Orders($first: Int!, $after: String, $query: String) { orders(first: $first, after: $after, query: $query) { nodes { ${orderFields} } pageInfo { hasNextPage endCursor } } }`, ...listed, result: { data: { orders: { nodes: [order], pageInfo } } } },
    'orders.get': { docs: `${ref}/order`, kind: 'read', graphql: `query Order($id: ID!) { order(id: $id) { ${orderFields} } }`, params: id, result: { data: { 'order?': order } } },
    'customers.list': { docs: `${ref}/customers`, kind: 'read', paging: 'customers', records: 'data.customers.nodes', graphql: `query Customers($first: Int!, $after: String, $query: String) { customers(first: $first, after: $after, query: $query) { nodes { ${customerFields} } pageInfo { hasNextPage endCursor } } }`, ...listed, result: { data: { customers: { nodes: [customer], pageInfo } } } },
    'customers.get': { docs: `${ref}/customer`, kind: 'read', graphql: `query Customer($id: ID!) { customer(id: $id) { ${customerFields} } }`, params: id, result: { data: { 'customer?': customer } } },
  },
});
