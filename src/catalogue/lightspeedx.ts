import { defineProvider } from '../catalogue.js';

/** Lightspeed Retail (X-Series): OAuth 2, an app Lightspeed has not approved connects at most 30 stores. Sales also
 * carry `payments` (a card's last four digits), `note`, `source` (register, outlet, cashier) and gift card numbers,
 * products image URLs, outlets an address, phone, email and coordinates, customers addresses; none is declared. A 429
 * holds an HTTP date in `Retry-After`, five-minute window: https://x-series-api.lightspeedhq.com/docs/rate_limiting */
const ref = 'https://x-series-api.lightspeedhq.com/reference';
const product = { id: 'string', variant_name: 'string', sku: 'string', family_id: 'string',
  prices: { price_excluding_tax: 'string', 'price_including_tax?': 'string' }, created_at: 'string', updated_at: 'string',
  'deleted_at?': 'string' } as const;
const sale = { id: 'string', 'receipt_number?': 'string', 'state?': 'string', 'customer_id?': 'string', 'date?': 'string',
  'totals?': { 'price?': 'number', 'price_incl_tax?': 'number', 'tax?': 'number' },
  'line_items?': [{ 'id?': 'string', 'product?': { 'id?': 'string', 'name?': 'string', 'sku?': 'string' }, 'quantity?': 'number' }],
  'updated_at?': 'string' } as const;
const customer = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string',
  'mobile?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: 'The maximum number of items to be returned in the response.' } } as const;

export const lightspeedx = defineProvider({
  id: 'lightspeedx', name: 'Lightspeed Retail (X-Series)', docs: 'https://x-series-api.lightspeedhq.com/docs/authorization',
  categories: ['ecommerce'],
  fields: [{ name: 'domainPrefix', title: 'Store domain prefix',
    help: 'The domain prefix of your store: mystore in mystore.retail.lightspeed.app.' }],
  // The authorize URL is Lightspeed's own; the token request and its refresh go to the store's host. The callback's
  // `domain_prefix` and the token answer's are never read: the prefix typed decides every host, and a code the person
  // approves on another store is sent to the typed store's token URL (what it answers is not stated).
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://secure.retail.lightspeed.app/connect',
    tokenUrl: 'https://{domainPrefix}.retail.lightspeed.app/api/1.0/token', authorizeParams: { response_type: 'code' },
    help: 'Sign in to the store whose domain prefix you typed, as a user with the admin role. The grant only reads: products (with their types, images, brands and tags, not their costs), every sale and payment, customers and customer groups (each customer\'s name, email, phones and addresses), current and historical inventory levels, outlets, the store\'s whole account configuration and its payment types.' }],
  // The retailer read needs `retailer:read` and `payment_types:read`: https://x-series-api.lightspeedhq.com/docs/scopes
  scopes: { default: ['products:read', 'sales:read', 'customers:read', 'inventory:read', 'outlets:read', 'retailer:read',
    'payment_types:read'] },
  // Version 2026-10, the current release (2027-01 is in Beta):
  // https://x-series-api.lightspeedhq.com/docs/versioning-strategy
  http: { baseUrl: 'https://{domainPrefix}.retail.lightspeed.app/api/2026-10', host: '*.retail.lightspeed.app',
    headers: { accept: 'application/json' }, retry: {} },
  identify: { request: { path: '/retailer' }, id: 'data.id', name: 'data.name' },
  // "This should be repeated until an empty collection is returned", whose `version.max` is null:
  // https://x-series-api.lightspeedhq.com/docs/pagination
  paging: { version: { kind: 'cursor', next: 'version.max', send: { query: 'after' } },
    offset: { kind: 'offset', send: { body: 'offset' } } },
  operations: {
    'products.list': { docs: `${ref}/listproducts`, path: '/products', paging: 'version', records: 'data', params: pageSize,
      result: { data: [product] } },
    'products.get': { docs: `${ref}/getproductbyid`, path: '/products/{id}', params: id, result: { data: product } },
    'sales.list': { docs: `${ref}/listsales`, path: '/sales', paging: 'version', records: 'data', params: pageSize,
      result: { data: [sale] } },
    'sales.get': { docs: `${ref}/getsalebyid`, path: '/sales/{id}', params: id, result: { data: sale } },
    // It returns personal data: each customer's name, email and phones, read with `customers:read`.
    'customers.list': { docs: `${ref}/listcustomers`, path: '/customers', paging: 'version', records: 'data', params: pageSize,
      result: { data: [customer] } },
    // It returns personal data: the customer's name, email and phones, read with `customers:read`.
    'customers.get': { docs: `${ref}/getcustomerbyid`, path: '/customers/{id}', params: id, result: { data: customer } },
    'outlets.list': { docs: `${ref}/listoutlets`, path: '/outlets', paging: 'version', records: 'data', params: pageSize,
      result: { data: [{ id: 'string', name: 'string', currency: 'string', display_prices: 'string', 'time_zone?': 'string',
        'deleted_at?': 'string' }] } },
    // A list sent by POST: it changes nothing. Offsets count from 0, 100 levels a page by default.
    'inventoryLevels.list': { docs: `${ref}/listinventorylevels`, method: 'POST', kind: 'read', path: '/inventory_levels',
      paging: 'offset',
      params: { location_ids: { in: 'body', type: ['string'], description: 'Optional outlet IDs to filter response by.' },
        size: { in: 'body', type: 'integer', description: 'Maximum levels to return. Zero uses the default.' } },
      result: [{ product_id: 'string', root_product_id: 'string', 'location_id?': 'string', current_inventory_level: 'number',
        quantity_to_procure: 'number', 'name?': 'string' }] },
  },
});
