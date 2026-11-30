import { defineProvider } from '../catalogue.js';

/** Recharge, subscriptions for a store: an API token with read scopes per object. Its OAuth 2 is for accepted partners'
 * apps, which a store installs from Recharge's link. Customers carry `hash` (their portal link's id), orders
 * `billing_address`, `shipping_address`, `client_details` and the customer's email; none is declared. A list refuses a
 * filter beside a cursor, so the lists take none: https://developer.rechargepayments.com/v2/cursor_pagination */
const customer = { id: 'integer', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'phone?': 'string',
  'subscriptions_active_count?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const order = { id: 'integer', 'customer?': { id: 'integer' }, 'status?': 'string', 'type?': 'string', 'total_price?': 'string',
  'currency?': 'string', 'processed_at?': 'string', 'updated_at?': 'string' } as const;
const subscription = { id: 'integer', 'customer_id?': 'integer', 'status?': 'string', 'product_title?': 'string', 'price?': 'string',
  'quantity?': 'integer', 'next_charge_scheduled_at?': 'string', 'updated_at?': 'string' } as const;
const product = { external_product_id: 'string', 'title?': 'string', 'brand?': 'string', 'vendor?': 'string', 'published_at?': 'string',
  'external_updated_at?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds, at most 250 (50 by default).' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const ref = 'https://developer.rechargepayments.com/v2';

export const recharge = defineProvider({
  id: 'recharge', name: 'Recharge', docs: `${ref}/authentication`,
  categories: ['ecommerce'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'A Recharge API token (Tools & apps > API tokens; only the store owner sees that page unless they let staff in), with Read access for Store, Customers, Orders, Subscriptions and Products and No access for everything else. With those it reads the store\'s details; its customers with their names, emails, phone numbers and addresses; its orders and charges, with buyers\' emails and addresses; its subscriptions and one-time purchases; its products and collections; and their metafields. It changes nothing. The token\'s API Client Secret, on its edit page, signs the webhooks it creates.' }],
  auth: [{ kind: 'key', send: { header: 'x-recharge-access-token' } }],
  // Each call names V2 (also "2021-11"), which would otherwise follow the store's default version:
  // https://developer.rechargepayments.com/v2/versioning. After a 429, "sleep for at least 2 seconds and then retry":
  // https://docs.getrecharge.com/docs/api-rate-limits
  http: { baseUrl: 'https://api.rechargeapps.com', headers: { 'x-recharge-version': 'v2' }, retry: { defaultWaitMs: 2000 } },
  identify: { request: { path: '/store' }, id: 'store.id', name: 'store.name' },
  // `t=<epoch>,v1=<hex>` over `<timestamp>.<body>`, keyed by the token's API Client Secret, refused past 48 hours; no
  // delivery id is documented: https://developer.rechargepayments.com/v2/webhooks_validation
  webhook: { kind: 'hmac', header: 'x-recharge-webhook-signature', signed: '{timestamp}.{body}', part: 'v1',
    timestamp: { part: 't', toleranceSeconds: 172_800 } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  operations: {
    // Customers: returns personal data (names, emails, phone numbers), read with `read_customers`.
    'customers.list': { docs: `${ref}/customers`, path: '/customers', paging: 'cursor', records: 'customers', params: limit,
      result: { customers: [customer] } },
    // A customer: returns personal data (a name, an email, a phone number), read with `read_customers`.
    'customers.get': { docs: `${ref}/customers`, path: '/customers/{id}', params: id, result: { customer } },
    'orders.list': { docs: `${ref}/orders`, path: '/orders', paging: 'cursor', records: 'orders', params: limit, result: { orders: [order] } },
    'orders.get': { docs: `${ref}/orders`, path: '/orders/{id}', params: id, result: { order } },
    'subscriptions.list': { docs: `${ref}/subscriptions`, path: '/subscriptions', paging: 'cursor', records: 'subscriptions', params: limit,
      result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions`, path: '/subscriptions/{id}', params: id, result: { subscription } },
    'products.list': { docs: `${ref}/products`, path: '/products', paging: 'cursor', records: 'products', params: limit,
      result: { products: [product] } },
    'products.get': { docs: `${ref}/products`, path: '/products/{external_product_id}',
      params: { external_product_id: { in: 'path', type: 'string', required: true } }, result: { product } },
  },
});
