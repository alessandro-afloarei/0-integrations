import { defineProvider } from '../catalogue.js';

/** Squarespace: a site's API key, for a custom application (its OAuth 2's token request needs a `User-Agent`, which the
 * engine does not send there). Every call sends `User-Agent`, which Squarespace asks to describe the app; an app may set
 * its own. Orders also carry `customerEmail`, `billingAddress`, `shippingAddress` and fulfilments' `trackingUrl`; the
 * entry declares none. A webhook subscription is OAuth only: none. https://developers.squarespace.com/commerce-apis/rate-limits */
const product = { id: 'string', 'type?': 'string', 'name?': 'string', 'storePageId?': 'string', 'urlSlug?': 'string',
  'isVisible?': 'boolean', 'createdOn?': 'string', 'modifiedOn?': 'string' } as const;
const order = { id: 'string', 'orderNumber?': 'string', 'createdOn?': 'string', 'modifiedOn?': 'string', 'fulfillmentStatus?': 'string',
  'paymentState?': 'string', 'grandTotal?': { 'currency?': 'string', 'value?': 'number' }, 'customerId?': 'string' } as const;
const cursor = { kind: 'cursor', next: 'pagination.nextPageCursor', more: 'pagination.hasNextPage', send: { query: 'cursor' } } as const;
const ref = 'https://developers.squarespace.com/commerce-apis';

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
  // A cursor cannot be sent beside a filter: each list is declared unfiltered. An empty list may come as null.
  paging: { cursor },
  operations: {
    'products.list': { docs: `${ref}/retrieve-all-products`, path: '/v2/commerce/products', paging: 'cursor', records: 'products',
      result: { 'products?': [product] } },
    'products.get': { docs: `${ref}/retrieve-specific-products`, path: '/v2/commerce/products/{productIds}',
      params: { productIds: { in: 'path', type: 'string', required: true, description: 'Up to 50 product ids, separated by commas.' } },
      result: { 'products?': [product] } },
    'orders.list': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders', paging: 'cursor', records: 'result',
      result: { 'result?': [order] } },
    'orders.get': { docs: `${ref}/retrieve-all-orders`, path: '/1.0/commerce/orders/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: order },
  },
});
