import { defineProvider } from '../catalogue.js';

/** BigCommerce: a store-level API account's token, which its pages name for a manual connection between a third-party
 * app and a store (an app's OAuth 2 starts from the store's install). Orders also carry `billing_address`,
 * `ip_address`, `geoip_country` and `customer_message`; the entry declares none. A webhook carries a header the app
 * names. 429 and its wait: https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/rate-limits */
const product = { id: 'integer', 'name?': 'string', 'sku?': 'string', 'price?': 'number', 'is_visible?': 'boolean',
  'date_created?': 'string', 'date_modified?': 'string' } as const;
const order = { id: 'integer', 'status?': 'string', 'status_id?': 'integer', 'payment_status?': 'string', 'currency_code?': 'string',
  'total_inc_tax?': 'string', 'customer_id?': 'number', 'date_created?': 'string', 'date_modified?': 'string' } as const;
const customer = { id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string',
  'date_created?': 'string', 'date_modified?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds, 50 by default.' } } as const;
const ref = 'https://docs.bigcommerce.com/developer/api-reference/rest/admin';

export const bigcommerce = defineProvider({
  id: 'bigcommerce', name: 'BigCommerce', docs: 'https://docs.bigcommerce.com/developer/docs/overview/api-fundamentals/api-accounts',
  categories: ['ecommerce'],
  fields: [{ name: 'storeHash', title: 'Store hash', help: 'The part after /stores/ in your API account\'s API path: abc123 for https://api.bigcommerce.com/stores/abc123/.' },
    { name: 'accessToken', title: 'Access token', secret: true,
      help: 'Create a store-level API account under Settings, Store-level API accounts, with the read-only Products, Orders, Customers and Information & Settings scopes; its scopes cannot be changed later. Every account also has the default scope, which reaches the store\'s webhooks and has no read-only form, and Metafields Access, standard by default, which creates and manages the account\'s own metafields. Orders read also shows each buyer\'s billing address, IP address and message; Customers read their names, emails and phones. The token does not expire: delete the API account to end it. An app that creates a webhook with this token puts an x-webhook-token header with a secret of its own in the webhook\'s headers; BigCommerce sends it on every callback, and nothing signs the body.' }],
  auth: [{ kind: 'key', send: { header: 'x-auth-token' } }],
  http: { baseUrl: 'https://api.bigcommerce.com/stores/{storeHash}', headers: { accept: 'application/json' },
    retry: { wait: { header: 'x-rate-limit-time-reset-ms', unit: 'ms' } } },
  // `id` is the store hash, the store's own.
  identify: { request: { path: '/v2/store' }, id: 'id', name: 'name' },
  // BigCommerce leaves a webhook's header names to the subscriber ("Custom headers can be added"): this entry's is
  // `x-webhook-token`, which the app puts with a secret of its own in the `headers` of the webhook it creates, and
  // BigCommerce sends "the specified headers" on each callback. A true answer vouches for the sender only: the
  // secret travels beside the body and signs nothing. No page documents a signature:
  // https://docs.bigcommerce.com/developer/api-reference/rest/integrations/webhooks/create-webhooks
  webhook: { kind: 'token', header: 'x-webhook-token' },
  // V3 lists count their pages; V2 orders start at page 1, a bare list:
  // https://docs.bigcommerce.com/developer/api-reference/rest/overview
  paging: { v3: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.pagination.total_pages' } },
    v2: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'products.list': { docs: `${ref}/catalog/products/get-products`, path: '/v3/catalog/products', paging: 'v3', records: 'data',
      params: limit, result: { data: [product] } },
    'products.get': { docs: `${ref}/catalog/products/get-product`, path: '/v3/catalog/products/{productId}',
      params: { productId: { in: 'path', type: 'integer', required: true } }, result: { data: product } },
    // The total with tax is a string, as the page types it and its sample answers it ("361.9500").
    'orders.list': { docs: `${ref}/management/orders/get-orders`, path: '/v2/orders', paging: 'v2', params: limit, result: [order] },
    'orders.get': { docs: `${ref}/management/orders/get-order`, path: '/v2/orders/{orderId}',
      params: { orderId: { in: 'path', type: 'integer', required: true } }, result: order },
    // Returns personal data: customers' names, emails and phones, behind the Customers scope alone. BigCommerce's terms
    // ask an app to delete them on the person's request or when the store deauthorizes it.
    'customers.list': { docs: `${ref}/management/customers/v3/get-customers`, path: '/v3/customers', paging: 'v3', records: 'data',
      params: limit, result: { data: [customer] } },
    // Returns personal data: a customer's name, email and phone, behind the Customers scope alone. BigCommerce's terms
    // ask an app to delete them on the person's request or when the store deauthorizes it.
    'customers.get': { docs: `${ref}/management/customers/v2/get-customer`, path: '/v2/customers/{customerId}',
      params: { customerId: { in: 'path', type: 'integer', required: true } }, result: customer },
  },
});
