import { defineProvider } from '../catalogue.js';

/** Shopify: OAuth 2 on the shop's own host, for an app outside the Shopify admin, then an existing admin-created app's
 * token. Shopify approves a public app before merchants can install it. Orders also carry `email`, `phone`,
 * `billingAddress`, `shippingAddress`, `clientIp` and `statusPageUrl`; the entry declares none of them:
 * https://shopify.dev/docs/apps/launch/distribution */
const product = { id: 'string', 'title?': 'string', 'status?': 'string', 'updatedAt?': 'string' } as const;
const order = { id: 'string', 'name?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string', 'displayFinancialStatus?': 'string',
  'displayFulfillmentStatus?': 'string', 'totalPriceSet?': { 'shopMoney?': { 'amount?': 'string', 'currencyCode?': 'string' } },
  'customer?': { id: 'string' } } as const;
const customer = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'defaultEmailAddress?': { 'emailAddress?': 'string' },
  'defaultPhoneNumber?': { 'phoneNumber?': 'string' }, 'defaultAddress?': { 'address1?': 'string', 'city?': 'string', 'country?': 'string', 'zip?': 'string' },
  'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const productFields = 'id title status updatedAt';
const orderFields = 'id name createdAt updatedAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } customer { id }';
const customerFields = 'id firstName lastName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } defaultAddress { address1 city country zip } createdAt updatedAt';
const pageInfo = { 'hasNextPage?': 'boolean', 'endCursor?': 'string' } as const;
const first = { first: { in: 'variables', type: 'integer', required: true, description: 'How many records a page holds, at most 250.' } } as const;
const id = { id: { in: 'variables', type: 'string', required: true, description: 'The global ID, as gid://shopify/<type>/<number>.' } } as const;
const shop = { name: 'shop', title: 'Shop', help: 'The name before .myshopify.com in your store\'s admin address: acme for acme.myshopify.com.' } as const;
const ref = 'https://shopify.dev/docs/api/admin-graphql/latest/queries';
const cursor = (connection: string) => ({ kind: 'cursor', next: `data.${connection}.pageInfo.endCursor`, more: `data.${connection}.pageInfo.hasNextPage`,
  send: { variables: 'after' } } as const);

export const shopify = defineProvider({
  id: 'shopify', name: 'Shopify', docs: 'https://shopify.dev/docs/api/admin-graphql',
  categories: ['ecommerce'],
  fields: [shop],
  // The code exchange asks an expiring offline token (`expiring=1`), which public apps created on or after April 1,
  // 2026, and all other apps created on or after December 1, 2026, must use; a public app still on non-expiring tokens
  // is delisted and blocked from new installs on January 1, 2027, and its requests are rejected from April 1, 2027. The
  // token lasts an hour, and each refresh returns a new refresh token. No token revoke exists: an uninstall ends the
  // app's access. Its terms ask an app to delete a shop's data within 30 days of an uninstall:
  // https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens
  // The callback's `hmac` is not checked: the shop is the value the person typed, never the callback's, and the `state`
  // and the client secret on the exchange stand for it; an app may check it itself. An App Store app must answer the
  // customers/data_request, customers/redact and shop/redact webhooks:
  // https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{shop}.myshopify.com/admin/oauth/authorize', tokenUrl: 'https://{shop}.myshopify.com/admin/oauth/access_token',
    scopeSeparator: ',', exchangeParams: { expiring: '1' }, send: { header: 'x-shopify-access-token' },
    help: 'Shopify approves a public app before merchants can install it, and reviews its use of protected customer data: orders and customers need that approval, and customers\' names, emails, phones and addresses need it for those fields too. The grant reads the shop\'s products, variants, collections and product feedback; its orders of the last 60 days with their transactions and fulfillments, its abandoned checkouts and its carrier services; and its customers with their names, emails, phones and addresses, its customer segments and, on B2B, its companies.' },
  // The privately made token of an app created in the store's admin: new ones can no longer be made. Shopify's terms
  // let a developer use it with the store owner's express authorization, for that store's service alone:
  // https://www.shopify.com/legal/api-terms
  { kind: 'key', fields: [shop, { name: 'accessToken', title: 'Admin API access token', secret: true,
    help: 'Only an existing app created in your store\'s admin: new ones can no longer be created. Find it under Settings, Apps and sales channels, Develop apps, your app, then the Admin API access token card (it is shown once). Give the app the read_products, read_orders and read_customers scopes; the token can do all its scopes allow, writes included. It does not expire: uninstalling the app ends it. Whether it reads customers\' names, addresses, phones and emails varies by your Shopify plan.' }],
  send: { header: 'x-shopify-access-token' } }],
  // `read_orders` reads orders of the last 60 days; older ones need `read_all_orders`, which Shopify approves:
  // https://shopify.dev/docs/api/usage/access-scopes
  scopes: { default: ['read_products', 'read_orders', 'read_customers'] },
  http: { baseUrl: 'https://{shop}.myshopify.com/admin/api/2026-10/graphql.json', host: '*.myshopify.com' },
  identify: { request: { graphql: 'query Shop { shop { id name } }' }, id: 'data.shop.id', name: 'data.shop.name' },
  // A 200 can hold `errors`, its code at `extensions.code`, a throttle included; a field the app is not approved for
  // answers `null` beside an `errors` entry, a failure too: https://shopify.dev/docs/api/usage/response-codes
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' }, rules: [{ when: { detail: 'THROTTLED' }, code: 'rate_limited' }] },
  paging: { products: cursor('products'), orders: cursor('orders'), customers: cursor('customers') },
  // HMAC-SHA256 of the raw body, base64, keyed by the app's client secret; `X-Shopify-Webhook-Id` is a header the
  // signature does not cover, so no delivery id: https://shopify.dev/docs/apps/build/webhooks/verify-deliveries
  webhook: { kind: 'hmac', header: 'x-shopify-hmac-sha256', encoding: 'base64' },
  operations: {
    // `read_products` also reads variants, collections and product feedback. A walk stops at 25,000 objects:
    // https://shopify.dev/docs/api/usage/limits
    'products.list': { docs: `${ref}/products`, kind: 'read', paging: 'products', records: 'data.products.nodes',
      graphql: `query Products($first: Int!, $after: String) { products(first: $first, after: $after) { nodes { ${productFields} } pageInfo { hasNextPage endCursor } } }`,
      params: first, result: { data: { products: { nodes: [product], pageInfo } } } },
    'products.get': { docs: `${ref}/product`, kind: 'read',
      graphql: `query Product($id: ID!) { product(id: $id) { ${productFields} } }`, params: id, result: { data: { 'product?': product } } },
    // Orders are protected customer data: a public app reads them once Shopify approves its access.
    'orders.list': { docs: `${ref}/orders`, kind: 'read', paging: 'orders', records: 'data.orders.nodes',
      graphql: `query Orders($first: Int!, $after: String) { orders(first: $first, after: $after) { nodes { ${orderFields} } pageInfo { hasNextPage endCursor } } }`,
      params: first, result: { data: { orders: { nodes: [order], pageInfo } } } },
    'orders.get': { docs: `${ref}/order`, kind: 'read',
      graphql: `query Order($id: ID!) { order(id: $id) { ${orderFields} } }`, params: id, result: { data: { 'order?': order } } },
    // Returns personal data: customers' names, emails, phones and addresses, protected customer data level 2. A public
    // app reads them once Shopify approves each field; an unapproved one answers an error.
    'customers.list': { docs: `${ref}/customers`, kind: 'read', paging: 'customers', records: 'data.customers.nodes',
      graphql: `query Customers($first: Int!, $after: String) { customers(first: $first, after: $after) { nodes { ${customerFields} } pageInfo { hasNextPage endCursor } } }`,
      params: first, result: { data: { customers: { nodes: [customer], pageInfo } } } },
    // Returns personal data: a customer's name, email, phone and address, protected customer data level 2. A public app
    // reads them once Shopify approves each field; an unapproved one answers an error.
    'customers.get': { docs: `${ref}/customer`, kind: 'read',
      graphql: `query Customer($id: ID!) { customer(id: $id) { ${customerFields} } }`, params: id, result: { data: { 'customer?': customer } } },
  },
});
