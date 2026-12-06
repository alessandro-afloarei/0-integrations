import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://docs.clover.com/dev/reference';
const item = { id: 'string', 'name?': 'string', 'sku?': 'string', 'price?': 'integer', 'priceType?': 'string', 'hidden?': 'boolean', 'available?': 'boolean', 'modifiedTime?': 'integer' } as const;
const order = { id: 'string', 'currency?': 'string', 'total?': 'integer', 'paymentState?': 'string', 'state?': 'string', 'createdTime?': 'integer', 'modifiedTime?': 'integer' } as const;
const customer = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'customerSince?': 'integer' } as const;
const limit = { in: 'query', type: 'integer', description: '100 by default, at most 1000.' } as const;
const webHosts = { 'api.clover.com': 'www.clover.com', 'api.eu.clover.com': 'www.eu.clover.com', 'api.la.clover.com': 'www.la.clover.com' } as const;
export const clover = defineProvider({
  id: 'clover', name: 'Clover', docs: 'https://docs.clover.com/dev/docs/high-trust-app-auth-flow', categories: ['ecommerce'],
  fields: [{ name: 'apiHost', title: 'Region', choices: ['api.clover.com', 'api.eu.clover.com', 'api.la.clover.com'], default: 'api.clover.com', help: "The merchant's Clover region: North America (api.clover.com), Europe (api.eu.clover.com) or Latin America (api.la.clover.com).", hosts: { webHost: webHosts } }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/oauth/v2/authorize', tokenUrl: 'https://{apiHost}/oauth/v2/token', refreshUrl: 'https://{apiHost}/oauth/v2/refresh', json: true, help: 'For a Clover merchant in North America, Europe or Latin America: a merchant in Asia Pacific (Australia, Singapore) or Japan cannot connect, a Payments Plus merchant cannot reach items or orders, and a healthcare merchant in a category Clover restricts cannot install an app that reads customers or inventory. Clover approves the developer\'s account, then reviews an app before it is published in the Clover App Market. The grant holds every permission the app was given, which the merchant approved when installing it (Read or Write for each data category, such as customers, employees, inventory, merchant, orders and payments), not only the reads this connection makes. In North America, each business location is its own merchant and connects on its own.' }],
  scopes: { default: [] },
  save: { merchant_id: 'callback.merchant_id' },
  http: { baseUrl: 'https://{apiHost}/v3/merchants/{merchant_id}', host: ['api.clover.com', 'api.eu.clover.com', 'api.la.clover.com', 'www.clover.com', 'www.eu.clover.com', 'www.la.clover.com'], headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: {} },
  identify: { request: {}, id: 'id', name: 'name' },
  webhook: { kind: 'token', header: 'x-clover-auth' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'elements' } },
  operations: {
    'items.list': { docs: `${ref}/inventorygetitems`, path: '/items', paging: 'offset', records: 'elements', params: { limit }, result: { elements: [item] } },
    'items.get': { docs: `${ref}/inventorygetitem`, path: '/items/{itemId}', notFound: 'null', params: { itemId: pathStr }, result: item },
    'orders.list': { docs: `${ref}/ordergetorders`, path: '/orders', paging: 'offset', records: 'elements', params: { limit }, result: { elements: [order] } },
    'orders.get': { docs: `${ref}/ordergetorder`, path: '/orders/{orderId}', notFound: 'null', params: { orderId: pathStr }, result: order },
    'customers.list': { docs: `${ref}/customersgetcustomers`, path: '/customers', paging: 'offset', records: 'elements', params: { limit }, result: { elements: [customer] } },
    'customers.get': { docs: `${ref}/customersgetcustomer`, path: '/customers/{customerId}', notFound: 'null', params: { customerId: pathStr }, result: customer },
  },
});
