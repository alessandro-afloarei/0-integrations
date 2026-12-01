import { defineProvider } from '../catalogue.js';

/** Recharge, subscriptions for a store: an API token with read scopes per object. Its OAuth 2 is for accepted partners'
 * apps, which a store installs from Recharge's link. Customers carry `hash` (their portal link's id), orders
 * `billing_address`, `shipping_address`, `client_details` and the customer's email; none is declared. Each list takes
 * its filters on the first page only: beside a cursor it accepts `limit` alone. */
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
/** A filter a list refuses beside its cursor: the walk sends it on the first page only. */
const first = (description: string) => ({ in: 'query', type: 'string', firstPage: true, description }) as const;
const created = { created_at_min: first('Created after this date.'), created_at_max: first('Created before this date.') } as const;
const updated = { updated_at_min: first('Updated after this date.'), updated_at_max: first('Updated before this date.') } as const;
const sortBy = <const E extends readonly string[]>(values: E) => ({ in: 'query', type: 'string', firstPage: true,
  description: '`id-desc` by default.', enum: values }) as const;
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
    'customers.list': { docs: `${ref}/customers`, path: '/customers', paging: 'cursor', records: 'customers',
      params: { ...limit, email: first('The customer with this email address.'),
        phone: first('The customer with this phone number, in E.164 form with its country code.'),
        external_customer_id: first('The customer with this id in the store\'s platform; an empty value is refused.'),
        ids: first('Customer ids, comma-separated integers.'), ...created, ...updated,
        sort_by: sortBy(['id-asc', 'id-desc', 'updated_at-asc', 'updated_at-desc', 'created_at-asc', 'created_at-desc']) },
      result: { customers: [customer] } },
    // A customer: returns personal data (a name, an email, a phone number), read with `read_customers`.
    'customers.get': { docs: `${ref}/customers`, path: '/customers/{id}', params: id, result: { customer } },
    // No `customer_email` filter: an order read names no buyer.
    'orders.list': { docs: `${ref}/orders`, path: '/orders', paging: 'cursor', records: 'orders',
      params: { ...limit, status: { in: 'query', type: 'string', firstPage: true,
        enum: ['cancelled', 'error', 'pending_charge_status', 'pending_fraud', 'queued', 'skipped', 'success'] },
      type: { in: 'query', type: 'string', firstPage: true, enum: ['checkout', 'recurring'] },
      customer_id: first('Orders of this customer.'), external_customer_id: first('Orders of the customer with this id in the store\'s platform.'),
      address_id: first('Orders for this address.'), charge_id: first('Orders of this charge.'),
      purchase_item_id: first('Orders of this subscription or one-time purchase.'), ids: first('Order ids, comma-separated integers.'),
      external_order_id: first('The order with this id in the store\'s platform.'),
      external_order_ids: first('Orders with these ids in the store\'s platform, comma-separated, at most 100.'),
      external_order_number: { in: 'query', type: 'integer', firstPage: true, description: 'The order number in the store\'s platform.' },
      external_product_ids: first('Orders holding any of these product ids, comma-separated.'),
      external_variant_ids: first('Orders holding any of these variant ids, comma-separated.'),
      has_external_order: first('Orders with or without an `external_order_id`.'),
      is_prepaid: { in: 'query', type: 'boolean', firstPage: true, description: '`true`: prepaid orders only; `false` filters nothing.' },
      ...created, ...updated,
      processed_at_min: first('Processed after this date.'), processed_at_max: first('Processed before this date.'),
      scheduled_at_min: first('Scheduled after this date.'), scheduled_at_max: first('Scheduled before this date.'),
      sort_by: sortBy(['id-asc', 'id-desc', 'updated_at-asc', 'updated_at-desc', 'processed_at-asc',
        'processed_at-desc', 'scheduled_at-asc', 'scheduled_at-desc']) },
      result: { orders: [order] } },
    'orders.get': { docs: `${ref}/orders`, path: '/orders/{id}', params: id, result: { order } },
    'subscriptions.list': { docs: `${ref}/subscriptions`, path: '/subscriptions', paging: 'cursor', records: 'subscriptions',
      params: { ...limit, status: { in: 'query', type: 'string', firstPage: true, enum: ['active', 'cancelled', 'expired'] },
        customer_id: first('Subscriptions of this customer.'),
        external_customer_id: first('Subscriptions of the customer with this id in the store\'s platform.'),
        address_id: first('Subscriptions for this address; not with `address_ids`.'),
        address_ids: first('Subscriptions for these addresses, comma-separated; not with `address_id`.'),
        external_variant_id: first('Subscriptions of this variant in the store\'s platform.'),
        ids: first('Subscription ids, comma-separated.'),
        bundles_only: { in: 'query', type: 'boolean', firstPage: true, description: 'Only subscriptions to a bundle; only `true` is accepted.' },
        ...created, ...updated, sort_by: sortBy(['id-asc', 'id-desc', 'created_at-asc', 'created_at-desc', 'updated_at-asc', 'updated_at-desc']) },
      result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions`, path: '/subscriptions/{id}', params: id, result: { subscription } },
    // Only custom (headless) stores can read products; stores on other platforms receive a 422 error.
    'products.list': { docs: `${ref}/products`, path: '/products', paging: 'cursor', records: 'products',
      params: { ...limit, external_product_ids: first('Products with these external product ids, comma-separated (`123,223`).') },
      result: { products: [product] } },
    'products.get': { docs: `${ref}/products`, path: '/products/{external_product_id}',
      params: { external_product_id: { in: 'path', type: 'string', required: true } }, result: { product } },
  },
});
