import { defineProvider } from '../catalogue.js';

/** Swell, its Backend API: the store id and a secret key, which reaches the whole store (no read names the store: a
 * connection has no account id). Orders and subscriptions also carry `billing` and `shipping` (names, addresses, phone
 * numbers), shipments `destination` and `label`, accounts `password_reset_url` and `cards`; none is declared. A 429
 * means a request waited 60 seconds for capacity: https://developers.swell.is/backend-api/rate-limits */
const product = { id: 'string', name: 'string', slug: 'string', 'active?': 'boolean', 'sku?': 'string', 'price?': 'number',
  'date_created?': 'string', 'date_updated?': 'string' } as const;
const order = { id: 'string', 'number?': 'string', account_id: 'string', 'status?': 'string', 'grand_total?': 'number',
  'currency?': 'string', 'date_created?': 'string', 'date_updated?': 'string' } as const;
const account = { id: 'string', email: 'string', 'first_name?': 'string', 'last_name?': 'string', 'phone?': 'string',
  'type?': 'string', 'date_created?': 'string', 'date_updated?': 'string' } as const;
const subscription = { id: 'string', 'account_id?': 'string', 'product_id?': 'string', 'status?': 'string', 'grand_total?': 'number',
  'currency?': 'string', 'date_period_end?': 'string', 'date_created?': 'string' } as const;
const shipment = { id: 'string', order_id: 'string', 'number?': 'string', 'carrier_name?': 'string', 'service_name?': 'string',
  'tracking_code?': 'string', 'canceled?': 'boolean', 'date_created?': 'string' } as const;
const returned = { id: 'string', order_id: 'string', 'number?': 'string', 'canceled?': 'boolean', 'received?': 'boolean',
  'currency?': 'string', 'date_created?': 'string', 'date_updated?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds, 1 to 1000 (15 by default).' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developers.swell.is/backend-api';

export const swell = defineProvider({
  id: 'swell', name: 'Swell', docs: `${ref}/authentication`,
  categories: ['ecommerce'],
  fields: [{ name: 'storeId', title: 'Store ID', help: 'At the top of the API keys page (Developer > API keys in the Swell dashboard).' },
    { name: 'secretKey', title: 'Secret key', secret: true,
      help: 'A secret key from Developer > API keys: sk_live_ for the live store, sk_test_ for its test environment. A secret key has no permissions to narrow: it reads and changes everything in the store. It can create payments, including on customers\' saved cards, issue refunds, change and delete orders, customers, products and subscriptions, and send customers email notifications. Add a key for this app alone, so you can revoke it.' }],
  auth: [{ kind: 'key', send: { basic: ['{storeId}', '{secretKey}'] } }],
  http: { baseUrl: 'https://api.swell.store', retry: {} },
  // No read names the store: a one-product page checks the key.
  identify: { request: { path: '/products', query: { limit: '1' } } },
  // `page` "Defaults to 1", `page_count` counts the pages:
  // https://developers.swell.is/backend-api/querying/pagination
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results', total: { pages: 'page_count' } } },
  operations: {
    'products.list': { docs: `${ref}/products/list-all-products`, path: '/products', paging: 'page', records: 'results', params: limit,
      result: { results: [product] } },
    'products.get': { docs: `${ref}/products/retrieve-a-product`, path: '/products/{id}', params: id, result: product },
    'orders.list': { docs: `${ref}/orders/list-all-orders`, path: '/orders', paging: 'page', records: 'results', params: limit,
      result: { results: [order] } },
    'orders.get': { docs: `${ref}/orders/retrieve-an-order`, path: '/orders/{id}', params: id, result: order },
    // Accounts (Swell's customers): returns personal data (emails, names, phone numbers); the secret key reads all.
    'customers.list': { docs: `${ref}/accounts/list-all-accounts`, path: '/accounts', paging: 'page', records: 'results', params: limit,
      result: { results: [account] } },
    // An account (a customer): returns personal data (an email, a name, a phone number); the secret key reads it.
    'customers.get': { docs: `${ref}/accounts/retrieve-an-account`, path: '/accounts/{id}', params: id, result: account },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-all-subscriptions`, path: '/subscriptions', paging: 'page', records: 'results',
      params: limit, result: { results: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/retrieve-a-subscription`, path: '/subscriptions/{id}', params: id, result: subscription },
    'shipments.list': { docs: `${ref}/shipments/list-all-shipments`, path: '/shipments', paging: 'page', records: 'results', params: limit,
      result: { results: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/retrieve-a-shipment`, path: '/shipments/{id}', params: id, result: shipment },
    'returns.list': { docs: `${ref}/returns/list-all-returns`, path: '/returns', paging: 'page', records: 'results', params: limit,
      result: { results: [returned] } },
    'returns.get': { docs: `${ref}/returns/retrieve-a-return`, path: '/returns/{id}', params: id, result: returned },
  },
});
