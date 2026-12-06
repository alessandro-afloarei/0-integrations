import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
const product = { id: 'integer', 'name?': 'string', 'sku?': 'string', 'price?': 'number', 'is_visible?': 'boolean', 'date_created?': 'string', 'date_modified?': 'string' } as const;
const order = { id: 'integer', 'status?': 'string', 'status_id?': 'integer', 'payment_status?': 'string', 'currency_code?': 'string', 'total_inc_tax?': 'string', 'customer_id?': 'number', 'date_created?': 'string', 'date_modified?': 'string' } as const;
const customer = { id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string', 'date_created?': 'string', 'date_modified?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds, 50 by default.' } } as const;
const ref = 'https://docs.bigcommerce.com/developer/api-reference/rest/admin';
export const bigcommerce = defineProvider({
  id: 'bigcommerce', name: 'BigCommerce', docs: 'https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/api-accounts', categories: ['ecommerce'],
  fields: [{ name: 'storeHash', title: 'Store hash', help: 'The part after /stores/ in your API account\'s API path: abc123 for https://api.bigcommerce.com/stores/abc123/.' }, { name: 'accessToken', title: 'Access token', secret: true, help: 'Create a store-level API account under Settings, Store-level API accounts, with the read-only Products, Orders, Customers and Information & Settings scopes; its scopes cannot be changed later. Every account also has the default scope, which reaches the store\'s webhooks and has no read-only form, and Metafields Access, standard by default, which creates and manages the account\'s own metafields. Orders read also shows each buyer\'s billing address, IP address and message; Customers read their names, emails and phones. The token does not expire: delete the API account to end it. An app that creates a webhook with this token puts an x-webhook-token header with a secret of its own in the webhook\'s headers; BigCommerce sends it on every callback, and nothing signs the body.' }],
  auth: [{ kind: 'key', send: { header: 'x-auth-token' } }],
  http: { baseUrl: 'https://api.bigcommerce.com/stores/{storeHash}', headers: { accept: 'application/json' }, retry: { wait: { header: 'x-rate-limit-time-reset-ms', unit: 'ms' } } },
  identify: { request: { path: '/v2/store' }, id: 'id', name: 'name' },
  webhook: { kind: 'token', header: 'x-webhook-token' },
  paging: { v3: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.pagination.total_pages' } }, v2: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'products.list': { docs: `${ref}/catalog/products/get-products`, path: '/v3/catalog/products', paging: 'v3', records: 'data', params: limit, result: { data: [product] } },
    'products.get': { docs: `${ref}/catalog/products/get-product`, path: '/v3/catalog/products/{productId}', params: { productId: pathInt }, result: { data: product } },
    'orders.list': { docs: `${ref}/management/orders/get-orders`, path: '/v2/orders', paging: 'v2', params: limit, result: [order] },
    'orders.get': { docs: `${ref}/management/orders/get-order`, path: '/v2/orders/{orderId}', params: { orderId: pathInt }, result: order },
    'customers.list': { docs: `${ref}/management/customers/v3/get-customers`, path: '/v3/customers', paging: 'v3', records: 'data', params: limit, result: { data: [customer] } },
    'customers.get': { docs: `${ref}/management/customers/v2/get-customer`, path: '/v2/customers/{customerId}', params: { customerId: pathInt }, result: customer },
  },
});
