import { defineProvider } from '../catalogue.js';

/** Medusa (Admin API v2), a secret API key sent as `Basic <key>`, unencoded; the entry only reads, and a connection has
 * no account id (`/admin/users/me` takes no key). Orders also carry `email`, `shipping_address`, `billing_address`,
 * `customer`, `transactions` and `payment_collections`; customers `addresses`; stock locations `address`; products and
 * line items `thumbnail`: none is declared. Answer shapes: https://docs.medusajs.com/api/download/admin (OpenAPI). */
const ref = 'https://docs.medusajs.com/api/admin';
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'The most items a page holds.' } } as const;
const product = { id: 'string', 'title?': 'string', 'handle?': 'string', 'status?': 'string', 'created_at?': 'string',
  'updated_at?': 'string' } as const;
const order = { id: 'string', 'status?': 'string', 'currency_code?': 'string', 'total?': 'number', 'customer_id?': 'string',
  'created_at?': 'string', 'updated_at?': 'string',
  'items?': [{ id: 'string', 'product_id?': 'string', 'quantity?': 'number', 'unit_price?': 'number' }] } as const;
const customer = { id: 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'phone?': 'string',
  'company_name?': 'string', 'has_account?': 'boolean', 'created_at?': 'string' } as const;
const returned = { id: 'string', 'status?': 'string', 'order_id?': 'string', 'display_id?': 'number', 'refund_amount?': 'number',
  'created_at?': 'string', 'received_at?': 'string' } as const;

export const medusa = defineProvider({
  id: 'medusa', name: 'Medusa', docs: `${ref}#2-api-token`,
  categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'Medusa backend host',
    help: 'The host of your Medusa application\'s backend URL, the server whose routes start with /admin, without https:// (a Medusa Cloud backend is <subdomain>.medusajs.app, or its custom domain), and its port if it is not 443 (api.example.com:8443). A backend on plain HTTP, such as the development server on localhost:9000, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'apiKey', title: 'Secret API key', secret: true,
    help: 'A secret API key, made under Settings, then Secret API Keys, in the Medusa Admin. It acts with the roles of the admin user who made it: without the RBAC module (an enterprise feature) Medusa enforces no access control, so the key can do all the Admin API does: create, change and delete products and customers, change and cancel orders and create them from draft orders, create fulfillments and shipments, capture and refund payments, invite and delete admin users, and make more API keys. With the RBAC module, make it as a user whose roles grant only view permissions (the Read only template) and api_key:create, which making a key needs.' }],
  // "Secret API keys must be sent using HTTP Basic authentication, not as a Bearer token": the key alone after `Basic`.
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Basic {token}' } }],
  http: { baseUrl: 'https://{host}/admin', host: '*' },
  identify: { request: { path: '/stores', query: { limit: '1' } } },
  // An error's `code` is "a slug code to indicate the type of the error".
  errors: { detail: 'code' },
  // `offset` skips records from 0 ("at page `1` the offset should be `0`"); `count` is "the total number of available
  // items": https://docs.medusajs.com/api/admin#pagination
  paging: {
    products: { kind: 'offset', send: { query: 'offset' }, list: 'products', total: { entries: 'count' } },
    orders: { kind: 'offset', send: { query: 'offset' }, list: 'orders', total: { entries: 'count' } },
    customers: { kind: 'offset', send: { query: 'offset' }, list: 'customers', total: { entries: 'count' } },
    locations: { kind: 'offset', send: { query: 'offset' }, list: 'stock_locations', total: { entries: 'count' } },
    inventoryItems: { kind: 'offset', send: { query: 'offset' }, list: 'inventory_items', total: { entries: 'count' } },
    returns: { kind: 'offset', send: { query: 'offset' }, list: 'returns', total: { entries: 'count' } },
  },
  operations: {
    'products.list': { docs: `${ref}/products/list-products`, path: '/products', paging: 'products', records: 'products',
      params: limit, result: { products: [product] } },
    'products.get': { docs: `${ref}/products/get-a-product`, path: '/products/{id}', notFound: 'null', params: id,
      result: { product } },
    'orders.list': { docs: `${ref}/orders/list-orders`, path: '/orders', paging: 'orders', records: 'orders',
      params: { ...limit, customer_id: { in: 'query', type: 'string' } }, result: { orders: [order] } },
    'orders.get': { docs: `${ref}/orders/get-an-order`, path: '/orders/{id}', notFound: 'null', params: id, result: { order } },
    // It returns personal data: a customer's name, email, phone and company, read with the key's admin user.
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers', paging: 'customers', records: 'customers',
      params: { ...limit, email: { in: 'query', type: 'string' } }, result: { customers: [customer] } },
    // It returns personal data: a customer's name, email, phone and company, read with the key's admin user.
    'customers.get': { docs: `${ref}/customers/get-a-customer`, path: '/customers/{id}', notFound: 'null', params: id,
      result: { customer } },
    // Medusa's stock locations.
    'locations.list': { docs: `${ref}/stock-locations/list-stock-locations`, path: '/stock-locations', paging: 'locations',
      records: 'stock_locations', params: limit, result: { stock_locations: [{ id: 'string', 'name?': 'string' }] } },
    'inventoryItems.list': { docs: `${ref}/inventory-items/list-inventory-items`, path: '/inventory-items', paging: 'inventoryItems',
      records: 'inventory_items', params: { ...limit, sku: { in: 'query', type: 'string' } },
      result: { inventory_items: [{ id: 'string', 'sku?': 'string', 'title?': 'string', 'stocked_quantity?': 'number',
        'reserved_quantity?': 'number', 'requires_shipping?': 'boolean' }] } },
    'returns.list': { docs: `${ref}/returns/list-returns`, path: '/returns', paging: 'returns', records: 'returns',
      params: { ...limit, order_id: { in: 'query', type: 'string' } }, result: { returns: [returned] } },
    'returns.get': { docs: `${ref}/returns/get-a-return`, path: '/returns/{id}', notFound: 'null', params: id,
      result: { return: returned } },
  },
});
