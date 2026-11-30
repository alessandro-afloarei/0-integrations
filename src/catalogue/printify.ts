import { defineProvider } from '../catalogue.js';

/** Printify: a personal access token, which its API terms let a merchant share with an app
 * (https://printify.com/api-terms/). Its OAuth 2, after Printify's approval, is not declared: its authorize request
 * names `app_id`, `accept_url` and `decline_url`, and its token answer an absolute `expire_at`. A connection has no
 * account id: it reaches every shop of the account. Orders also carry `address_to` (the recipient's name, email,
 * phone, address), shipment tracking links and `printify_connect`: none declared. 600 requests a minute, then 429s:
 * https://developers.printify.com/ */
const ref = 'https://developers.printify.com/';
const shopId = { shop_id: { in: 'path', type: 'integer', required: true, description: 'A shop of the account, from `shops.list`.' } } as const;
const page = { limit: { in: 'query', type: 'integer', description: 'Results a page, at most 50.' } } as const;
const product = { id: 'string', 'title?': 'string', 'visible?': 'boolean', 'is_locked?': 'boolean', 'blueprint_id?': 'integer',
  'print_provider_id?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const order = { id: 'string', 'app_order_id?': 'string', 'status?': 'string', 'total_price?': 'integer', 'total_shipping?': 'integer',
  'total_tax?': 'integer', 'created_at?': 'string', 'line_items?': [{ 'product_id?': 'string', 'variant_id?': 'integer', 'quantity?': 'integer' }] } as const;

export const printify = defineProvider({
  id: 'printify', name: 'Printify', docs: ref,
  categories: ['ecommerce'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true,
    help: 'Your own, or one a Printify merchant gives you: Printify\'s API terms let a merchant share it. Generate it under My Profile > Connections with only the scopes shops.read, products.read and orders.read (it then reads the account\'s shops, products and orders, with each order\'s recipient name, email, phone and address). A token lasts a year. Not for a Printful Enterprise account: this connects to Printify.' }],
  auth: [{ kind: 'key' }],
  // Every request names its client: the page asks the client's type or the app's name.
  http: { baseUrl: 'https://api.printify.com/v1', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)',
    'content-type': 'application/json;charset=utf-8' }, retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/shops.json' } },
  // A webhook's secret is the one set on its subscription; `id` names the event.
  webhook: { kind: 'hmac', header: 'x-pfy-signature', prefix: 'sha256=', deliveryId: { body: ['id'] } },
  // Pages count from 1; `last_page` is the last.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'last_page' } },
    orders: { kind: 'page', send: { query: 'page' }, list: 'data' } },
  operations: {
    'shops.list': { docs: ref, path: '/shops.json', result: [{ id: 'integer', 'title?': 'string', 'sales_channel?': 'string' }] },
    'products.list': { docs: ref, path: '/shops/{shop_id}/products.json', paging: 'page', records: 'data', params: { ...shopId, ...page },
      result: { data: [product] } },
    'products.get': { docs: ref, path: '/shops/{shop_id}/products/{product_id}.json', notFound: 'null',
      params: { ...shopId, product_id: { in: 'path', type: 'string', required: true } }, result: product },
    // Orders' samples carry no `last_page`, so an empty page ends the walk.
    'orders.list': { docs: ref, path: '/shops/{shop_id}/orders.json', paging: 'orders', records: 'data',
      params: { ...shopId, ...page, status: { in: 'query', type: 'string', description: 'An order status (pending, on-hold, in-production, fulfilled, canceled…).' },
        sku: { in: 'query', type: 'string', description: 'Orders holding a product of this SKU.' } },
      result: { data: [order] } },
    'orders.get': { docs: ref, path: '/shops/{shop_id}/orders/{order_id}.json', notFound: 'null',
      params: { ...shopId, order_id: { in: 'path', type: 'string', required: true } }, result: order },
  },
});
