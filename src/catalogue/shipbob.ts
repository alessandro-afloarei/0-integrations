import { defineProvider } from '../catalogue.js';

/** ShipBob: OAuth 2 for apps other accounts install, then a personal access token for the account's own use; both act
 * as the account's root user (https://developer.shipbob.com/auth.md). A connection has no account id: a channel is one
 * app's. Orders also carry `recipient` (name, email, phone, address) and shipments with tracking links: none declared.
 * No customers read exists. A 429 says the wait: https://developer.shipbob.com/rate-limit.md */
const ref = 'https://developer.shipbob.com/2026-07/api';
const order = { id: 'integer', 'order_number?': 'string', 'reference_id?': 'string', 'status?': 'string', 'created_date?': 'string',
  'purchase_date?': 'string', 'financials?': { 'total_price?': 'number' },
  'products?': [{ 'id?': 'integer', 'sku?': 'string', 'quantity?': 'integer' }] } as const;
const product = { id: 'integer', 'name?': 'string', 'type?': 'string', 'created_on?': 'string', 'updated_on?': 'string' } as const;
const returned = { id: 'integer', 'reference_id?': 'string', 'status?': 'string', 'return_type?': 'string', 'original_shipment_id?': 'integer',
  'store_order_id?': 'string', 'insert_date?': 'string', 'completed_date?': 'string' } as const;
const date = { in: 'query', type: 'string', description: 'A date and time.' } as const;
const pageSize = { PageSize: { in: 'query', type: 'integer', description: 'Records a page.' } } as const;

export const shipbob = defineProvider({
  id: 'shipbob', name: 'ShipBob', docs: 'https://developer.shipbob.com/auth.md',
  categories: ['ecommerce'],
  fields: [{ name: 'apiToken', title: 'Personal access token', secret: true,
    help: 'For your own ShipBob account: ShipBob requires OAuth 2 for an app many accounts use. Generate it as the account\'s root user under Integrations > API Tokens. It never expires and has full access to the account: it can also create and cancel orders that ShipBob then fulfils and ships, change products and inventory, create warehouse receiving orders and returns, read billing, and manage webhooks. A sandbox account cannot connect: this connects to production.' }],
  // PKCE (S256) is required; the client secret is sent too. Without `response_mode=form_post`, the page says the code
  // comes back in the redirect's fragment. A refresh returns a new refresh token, valid 30 days; an access token lasts
  // an hour.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.shipbob.com/connect/authorize', tokenUrl: 'https://auth.shipbob.com/connect/token',
    authorizeParams: { response_type: 'code' },
    help: 'Install it as the account\'s root user: ShipBob connects every app as the root user. Approving lets the app read your orders (with each recipient\'s name, email, phone and address), products, inventory, fulfilment locations, returns and channels, and stay connected while you are away.' },
  { kind: 'key' }],
  scopes: { default: ['offline_access', 'channels_read', 'orders_read', 'products_read', 'inventory_read', 'locations_read', 'returns_read'] },
  // Production only: the sandbox moves both the sign-in host and the API host. Its version is in the path:
  // https://developer.shipbob.com/2026-07/versioning.md
  http: { baseUrl: 'https://api.shipbob.com/2026-07', retry: { wait: { header: 'x-retry-after', unit: 's' } } },
  identify: { request: { path: '/channel' } },
  // A version removed answers 410 with `error`: https://developer.shipbob.com/errors.md
  errors: { detail: 'error' },
  // https://developer.shipbob.com/webhooks.md
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  operations: {
    // One page: another page is marked only by a `next-page` response header:
    // https://developer.shipbob.com/2026-07/faq.md
    'orders.list': { docs: `${ref}/orders/get-orders`, path: '/order',
      params: { Page: { in: 'query', type: 'integer', description: 'The page of orders to get.' },
        Limit: { in: 'query', type: 'integer', description: 'Orders a page.' }, SortOrder: { in: 'query', type: 'string', enum: ['Newest', 'Oldest'] },
        StartDate: date, EndDate: date, LastUpdateStartDate: date, LastUpdateEndDate: date },
      result: [order] },
    'orders.get': { docs: `${ref}/orders/get-order`, path: '/order/{orderId}', notFound: 'null',
      params: { orderId: { in: 'path', type: 'integer', required: true } }, result: order },
    // One page: the answer names `next` and `next_cursor` with no meaning stated, and the list takes no cursor.
    'products.list': { docs: `${ref}/products/get-products`, path: '/product',
      params: { ...pageSize, Search: { in: 'query', type: 'string', description: 'Matches a name, SKU, inventory id or product id.' } },
      result: { 'items?': [product] } },
    'products.get': { docs: `${ref}/products/get-product`, path: '/product/{productId}', notFound: 'null',
      params: { productId: { in: 'path', type: 'integer', required: true } }, result: product },
    'inventory.list': { docs: `${ref}/inventory/get-all-inventory-levels`, path: '/inventory-level', paging: 'next', records: 'items',
      params: { ...pageSize, IsActive: { in: 'query', type: 'boolean' } },
      result: { 'items?': [{ inventory_id: 'integer', 'name?': 'string', 'sku?': 'string', 'total_on_hand_quantity?': 'integer',
        'total_fulfillable_quantity?': 'integer', 'total_committed_quantity?': 'integer', 'total_sellable_quantity?': 'integer',
        'total_backordered_quantity?': 'integer' }] } },
    'locations.list': { docs: `${ref}/locations/get-locations`, path: '/location',
      params: { IncludeInactive: { in: 'query', type: 'boolean' }, AccessGranted: { in: 'query', type: 'boolean' } },
      result: [{ id: 'integer', 'name?': 'string', 'abbreviation?': 'string', 'timezone?': 'string', 'is_active?': 'boolean',
        'access_granted?': 'boolean' }] },
    'returns.list': { docs: `${ref}/returns/get-return-orders`, path: '/return', paging: 'next', records: 'items',
      params: { Status: { in: 'query', type: 'string', description: 'Statuses, comma-separated (AwaitingArrival, Arrived, Processing, Completed, Cancelled).' },
        StartDate: date, EndDate: date, Limit: { in: 'query', type: 'integer', description: 'Returns a page.' } },
      result: { 'items?': [returned] } },
    'returns.get': { docs: `${ref}/returns/get-return-order`, path: '/return/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: returned },
  },
});
