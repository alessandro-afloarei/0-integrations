import { defineProvider } from '../catalogue.js';

/** Yotpo API V3 for one merchant's own store; an app many merchants install uses Yotpo's partner OAuth 2.0, installed
 * through Yotpo and not declared. Orders also carry the customer's email, names and phone, `billing_address`,
 * `shipping_address`, `custom_properties` (a customer's address and phone), `checkout_token`, `landing_site_url` and
 * tracking links: none declared. Webhooks are unsigned: https://docs.yotpo.com/docs/about-webhook-events */
const ref = 'https://docs.yotpo.com/reference';
const limit = { limit: { in: 'query', type: 'integer', description: 'Results a page, from 1 to 100; 100 by default.' } } as const;
const order = { yotpo_id: 'integer', 'external_id?': 'string', 'order_date?': 'string', 'total_price?': 'number', 'currency?': 'string',
  'payment_status?': 'string', 'customer?': { 'external_id?': 'string' },
  'line_items?': [{ 'product_id?': 'integer', 'external_product_id?': 'string', 'quantity?': 'integer' }] } as const;
const product = { yotpo_id: 'integer', 'external_id?': 'string', 'name?': 'string', 'status?': 'string', 'url?': 'string',
  'price?': 'number', 'currency?': 'string', 'updated_at?': 'string' } as const;
/** "Can't come with page_info or limit.": sent on the first page only; Yotpo refuses it beside `limit`. */
const externalIds = (noun: string) => ({ in: 'query', type: 'string', firstPage: true,
  description: `Up to 100 of your store's ${noun} ids, comma-separated without spaces; not with \`limit\`.` }) as const;
const orderDate = (edge: string) => ({ in: 'query', type: 'string',
  description: `Orders created ${edge} this time, a full ISO 8601 date and time (2024-01-01T00:00:00Z); a date alone is refused.` }) as const;

export const yotpo = defineProvider({
  id: 'yotpo', name: 'Yotpo', docs: `${ref}/yotpo-authentication`,
  categories: ['ecommerce'],
  fields: [{ name: 'storeId', title: 'Store ID', help: 'Your Yotpo Store ID (formerly called the app key): every API path names it.' },
  { name: 'apiSecret', title: 'API secret', secret: true,
    help: 'For your own Yotpo store: Yotpo says this token integrates one merchant\'s store, and an app that many merchants install uses its app partners OAuth 2.0 instead, which this connection does not offer (Yotpo admits partners after a qualification, and their apps are installed through Yotpo). Only a Yotpo account admin can see the API secret: a teammate with staff permissions cannot connect. No Yotpo page offers a read-only secret: the token reaches the whole store on api.yotpo.com, so it can also create and update orders, fulfillments, products, collections and customers (an order with a successful fulfillment can send its customer a review request email), send the store\'s events with shopper data to any address through webhook subscriptions, move customers between VIP tiers, and delete or anonymize a shopper\'s data.' }],
  // No expiry is stated: the token is kept until a call refuses it. https://docs.yotpo.com/reference/authentication
  auth: [{ kind: 'token', send: { header: 'x-yotpo-token' },
    request: { url: 'https://api.yotpo.com/core/v3/stores/{storeId}/access_tokens', json: true, body: { secret: '{apiSecret}' } } }],
  // 5 requests a second per store; a 429 names its wait in Retry-After seconds:
  // https://docs.yotpo.com/docs/rate-limiting
  http: { baseUrl: 'https://api.yotpo.com/core/v3/stores/{storeId}', retry: {} },
  // The token request checks the secret against the store ID, the store's own id.
  identify: { id: '{connection.storeId}' },
  paging: { cursor: { kind: 'cursor', next: 'pagination.next_page_info', send: { query: 'page_info' } } },
  operations: {
    'products.list': { docs: `${ref}/retrieve-products`, path: '/products', paging: 'cursor', records: 'products',
      params: { ...limit, external_ids: { in: 'query', type: 'string', firstPage: true,
        description: 'Up to 100 of your store\'s product ids, comma-separated; not with `limit`, and the answer is one page.' } },
      result: { products: [product] } },
    'products.get': { docs: `${ref}/retrieve-product-by-id`, path: '/products/{yotpo_product_id}', notFound: 'null',
      params: { yotpo_product_id: { in: 'path', type: 'integer', required: true } }, result: { product } },
    'orders.list': { docs: `${ref}/retrieve-orders`, path: '/orders', paging: 'cursor', records: 'orders',
      params: { ...limit, external_ids: externalIds('order'), order_date_min: orderDate('on or after'), order_date_max: orderDate('on or before') },
      result: { orders: [order] } },
    'orders.get': { docs: `${ref}/retrieve-order-by-id`, path: '/orders/{yotpo_order_id}', notFound: 'null',
      params: { yotpo_order_id: { in: 'path', type: 'string', required: true } }, result: { order } },
    // Returns personal data: each customer's email, phone and name. Yotpo puts no permission of its own on them.
    'customers.list': { docs: `${ref}/retrieve-customers`, path: '/customers', paging: 'cursor', records: 'customers',
      params: { ...limit, external_ids: externalIds('customer'), email: { in: 'query', type: 'string', description: 'The customer\'s email address.' },
        phone_number: { in: 'query', type: 'string', description: 'In E.164 form (+11231234567); customers may share one.' },
        updated_at_min: { in: 'query', type: 'string', description: 'Customers updated from this day, YYYY-MM-DD.' } },
      result: { customers: [{ 'external_id?': 'string', 'email?': 'string', 'phone_number?': 'string', 'first_name?': 'string',
        'last_name?': 'string', 'account_created_at?': 'string', 'account_updated_at?': 'string' }] } },
  },
});
