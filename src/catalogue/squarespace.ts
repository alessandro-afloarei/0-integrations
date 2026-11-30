import { defineProvider } from '../catalogue.js';

/** Squarespace: a site's API key, for a custom application (its OAuth 2's token request needs a `User-Agent`). Each
 * call sends `User-Agent`, which Squarespace asks to describe the app; an app may set its own. Orders also carry
 * `customerEmail`, `billingAddress`, `shippingAddress` and `trackingUrl`; none is declared. Webhooks: OAuth only. 429s:
 * https://developers.squarespace.com/commerce-apis/rate-limits */
const product = { id: 'string', 'type?': 'string', 'name?': 'string', 'storePageId?': 'string', 'urlSlug?': 'string',
  'isVisible?': 'boolean', 'createdOn?': 'string', 'modifiedOn?': 'string' } as const;
const order = { id: 'string', 'orderNumber?': 'string', 'createdOn?': 'string', 'modifiedOn?': 'string', 'fulfillmentStatus?': 'string',
  'paymentState?': 'string', 'grandTotal?': { 'currency?': 'string', 'value?': 'number' }, 'customerId?': 'string' } as const;
const cursor = { kind: 'cursor', next: 'pagination.nextPageCursor', more: 'pagination.hasNextPage', send: { query: 'cursor' } } as const;
const ref = 'https://developers.squarespace.com/commerce-apis';
const modified = (edge: string, other: string) => ({ in: 'query', type: 'string', firstPage: true,
  description: `Orders modified ${edge} this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with \`${other}\`.` }) as const;

export const squarespace = defineProvider({
  id: 'squarespace', name: 'Squarespace', docs: `${ref}/authentication-and-permissions`,
  categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For a custom application on your own site, on the Commerce Advanced plan. Under Settings, Advanced, Developer API Keys, generate a key with Read Only on the Orders and Products APIs: Orders read also shows customers\' names, emails and addresses. It is shown once and never expires while the site is active.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.squarespace.com', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' },
    retry: { defaultWaitMs: 60_000 } },
  // The site that owns the key: https://developers.squarespace.com/commerce-apis/retrieve-basic-site-info
  identify: { request: { path: '/1.0/authorization/website' }, id: 'id', name: 'title' },
  errors: { detail: 'type' },
  // The orders page says a cursor goes alone ("Cannot be used with other parameters."), so the orders filters go on the
  // first page only; the products page states no such rule, and products are listed unfiltered. An empty list may come
  // as null.
  paging: { cursor },
  operations: {
    'products.list': { docs: `${ref}/retrieve-all-products`, path: '/v2/commerce/products', paging: 'cursor', records: 'products',
      result: { 'products?': [product] } },
    'products.get': { docs: `${ref}/retrieve-specific-products`, path: '/v2/commerce/products/{productIds}',
      params: { productIds: { in: 'path', type: 'string', required: true, description: 'Up to 50 product ids, separated by commas.' } },
      result: { 'products?': [product] } },
    'orders.list': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders', paging: 'cursor', records: 'result',
      params: { customerId: { in: 'query', type: 'string', firstPage: true, description: 'Orders of this customer.' },
        modifiedAfter: modified('after', 'modifiedBefore'), modifiedBefore: modified('before', 'modifiedAfter'),
        fulfillmentStatus: { in: 'query', type: 'string', firstPage: true, enum: ['PENDING', 'FULFILLED', 'CANCELED'] },
        paymentStates: { in: 'query', type: 'string', firstPage: true,
          description: 'Comma-separated, of NOT_CHARGED, AUTHORIZED, PAID, REFUNDED, PENDING, FAILED, REFUND_PENDING, REFUND_FAILED and PARTIALLY_PAID; NOT_CHARGED, AUTHORIZED, PAID and REFUNDED by default.' } },
      result: { 'result?': [order] } },
    'orders.get': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: order },
  },
});
