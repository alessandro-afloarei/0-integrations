import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
const product = { id: 'integer', 'brand?': 'string', 'published?': 'boolean', 'visibility?': 'string', 'requires_shipping?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const order = { id: 'integer', 'status?': 'string', 'payment_status?': 'string', 'total?': 'string', 'currency?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'customer?': { 'id?': 'integer' } } as const;
const customer = { id: 'integer', 'name?': 'string', 'email?': 'string', 'phone?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'How many records a page holds, 30 by default, at most 200.' } } as const;
const id = { id: pathInt } as const;
const ref = 'https://nuvemshop.dev/en-US/api/resources/2026-11';
export const tiendanube = defineProvider({
  id: 'tiendanube', name: 'Tiendanube', docs: 'https://nuvemshop.dev/en-US/api/authentication', categories: ['ecommerce'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.tiendanube.com/apps/{clientId}/authorize', tokenUrl: 'https://www.tiendanube.com/apps/authorize/token', json: true, help: 'The store owner approves the scopes the app set in Tiendanube\'s Partners Portal: read_products, read_orders and read_customers for these reads. Orders show buyers\' names, emails, phones, identification numbers and addresses; customers their names, emails, phones, identification numbers and addresses. The token does not expire: a new connection of the same app to the store, or uninstalling the app, ends it. A public app is listed after Tiendanube\'s homologation.' }],
  scopes: { default: [] },
  save: { userId: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] },
  http: { baseUrl: 'https://api.tiendanube.com/2026-11/{userId}', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: { wait: { header: 'x-rate-limit-reset', unit: 'ms' } } },
  identify: { id: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] },
  paging: { link: { kind: 'linkHeader' } },
  webhook: { kind: 'hmac', header: 'x-linkedstore-hmac-sha256' },
  operations: {
    'products.list': { docs: `${ref}/product`, path: '/products', paging: 'link', params: perPage, result: [product] },
    'products.get': { docs: `${ref}/product`, path: '/products/{id}', params: id, result: product },
    'orders.list': { docs: `${ref}/order`, path: '/orders', paging: 'link', params: { created_at_min: { in: 'query', type: 'string', description: 'Orders created after this ISO 8601 date.' }, created_at_max: { in: 'query', type: 'string', description: 'Orders created before this ISO 8601 date.' }, ...perPage }, result: [order] },
    'orders.get': { docs: `${ref}/order`, path: '/orders/{id}', params: id, result: order },
    'customers.list': { docs: `${ref}/customer`, path: '/customers', paging: 'link', params: perPage, result: [customer] },
    'customers.get': { docs: `${ref}/customer`, path: '/customers/{id}', params: id, result: customer },
  },
});
