import { defineProvider } from '../catalogue.js';

/** Clover: OAuth 2 (v2, a high-trust app with its secret), North America only; Clover approves the developer account
 * and reviews an app before merchants use it in production. The merchant read also holds its owner's `pin` and
 * `unhashedPin`, orders their `customers`, `payments` and `note`; none is declared. Its developer agreement does not
 * render to a reader. A 429 past 16 calls a second per token: https://docs.clover.com/dev/docs/api-usage-rate-limits */
const ref = 'https://docs.clover.com/dev/reference';
const item = { id: 'string', 'name?': 'string', 'sku?': 'string', 'price?': 'integer', 'priceType?': 'string',
  'hidden?': 'boolean', 'available?': 'boolean', 'modifiedTime?': 'integer' } as const;
const order = { id: 'string', 'currency?': 'string', 'total?': 'integer', 'paymentState?': 'string', 'state?': 'string',
  'createdTime?': 'integer', 'modifiedTime?': 'integer' } as const;
const customer = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'customerSince?': 'integer' } as const;
const limit = { in: 'query', type: 'integer', description: '100 by default, at most 1000.' } as const;

export const clover = defineProvider({
  id: 'clover', name: 'Clover', docs: 'https://docs.clover.com/dev/docs/high-trust-app-auth-flow',
  categories: ['ecommerce'],
  fields: [{ name: 'merchantId', title: 'Merchant ID',
    help: 'The 13-character merchant ID of the business location: on the Merchant Dashboard\'s User Settings page below the merchant\'s name, or in the dashboard\'s address (88TJMM2T52WQ2 in clover.com/home/m/88TJMM2T52WQ2/items). Clover also sends it to your app as merchant_id with the authorization code. A merchant with several locations has one ID for each.' }],
  // The token request and its refresh are JSON; the answer states the token's end as a Unix time (no `expires_in`),
  // so a token is used until it is refused. A refresh token is single use:
  // https://docs.clover.com/dev/docs/refresh-access-tokens
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.clover.com/oauth/v2/authorize', tokenUrl: 'https://api.clover.com/oauth/v2/token',
    refreshUrl: 'https://api.clover.com/oauth/v2/refresh', json: true,
    help: 'For a Clover merchant in North America: a merchant elsewhere (Europe, Latin America) cannot connect, and a Payments Plus merchant cannot reach items or orders. The grant holds every permission the app was given, which the merchant approved when installing it (Read or Write for each data category, such as customers, employees, inventory, merchant, orders and payments), not only the reads this connection makes. In Europe each customer field beyond the name needs its own permission.' }],
  scopes: { default: [] },
  // Every call names the app (`User-Agent` is required).
  http: { baseUrl: 'https://api.clover.com/v3/merchants/{merchantId}',
    headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: {} },
  identify: { request: {}, id: 'id', name: 'name' },
  // The `X-Clover-Auth` header holds the app's Clover Auth Code key; a message names no delivery id:
  // https://docs.clover.com/dev/docs/webhooks
  webhook: { kind: 'token', header: 'x-clover-auth' },
  // `offset` is "the number of line items that are excluded from the search results"; a list is `elements`:
  // https://docs.clover.com/dev/docs/paginating-elements
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'elements' } },
  operations: {
    'items.list': { docs: `${ref}/inventorygetitems`, path: '/items', paging: 'offset', records: 'elements', params: { limit },
      result: { elements: [item] } },
    'items.get': { docs: `${ref}/inventorygetitem`, path: '/items/{itemId}', notFound: 'null',
      params: { itemId: { in: 'path', type: 'string', required: true } }, result: item },
    'orders.list': { docs: `${ref}/ordergetorders`, path: '/orders', paging: 'offset', records: 'elements', params: { limit },
      result: { elements: [order] } },
    'orders.get': { docs: `${ref}/ordergetorder`, path: '/orders/{orderId}', notFound: 'null',
      params: { orderId: { in: 'path', type: 'string', required: true } }, result: order },
    // It returns personal data: each customer's first and last name, read with the app's Read customers permission,
    // which in Europe reaches only these fields; each other one (emails, phones, addresses, cards) has its own
    // per-field permission and comes only with `expand`, which the entry does not send.
    'customers.list': { docs: `${ref}/customersgetcustomers`, path: '/customers', paging: 'offset', records: 'elements',
      params: { limit }, result: { elements: [customer] } },
    // It returns personal data: the customer's first and last name, read with the app's Read customers permission,
    // which in Europe reaches only these fields; each other one has its own per-field permission.
    'customers.get': { docs: `${ref}/customersgetcustomer`, path: '/customers/{customerId}', notFound: 'null',
      params: { customerId: { in: 'path', type: 'string', required: true } }, result: customer },
  },
});
