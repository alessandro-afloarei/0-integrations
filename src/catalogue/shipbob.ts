import { defineProvider } from '../catalogue.js';
import { pathInt, queryBool } from '../catalogue-helpers.js';
const ref = 'https://developer.shipbob.com/2026-07/api';
const order = { id: 'integer', 'order_number?': 'string', 'reference_id?': 'string', 'status?': 'string', 'created_date?': 'string', 'purchase_date?': 'string', 'financials?': { 'total_price?': 'number' }, 'products?': [{ 'id?': 'integer', 'sku?': 'string', 'quantity?': 'integer' }] } as const;
const product = { id: 'integer', 'name?': 'string', 'type?': 'string', 'created_on?': 'string', 'updated_on?': 'string' } as const;
const returned = { id: 'integer', 'reference_id?': 'string', 'status?': 'string', 'return_type?': 'string', 'original_shipment_id?': 'integer', 'store_order_id?': 'string', 'insert_date?': 'string', 'completed_date?': 'string' } as const;
const date = { in: 'query', type: 'string', description: 'A date and time.' } as const;
const pageSize = { PageSize: { in: 'query', type: 'integer', description: 'Records a page.' } } as const;
export const shipbob = defineProvider({
  id: 'shipbob', name: 'ShipBob', docs: 'https://developer.shipbob.com/auth.md', categories: ['ecommerce'],
  fields: [{ name: 'apiToken', title: 'Personal access token', secret: true, help: 'For your own ShipBob account: ShipBob requires OAuth 2, the first way to connect, for an app many accounts use. Generate it as the account\'s root user under Integrations > API Tokens. It never expires and has full access to the account: it can also create and cancel orders that ShipBob then fulfils and ships, change where a shipment goes, change products and inventory, create warehouse receiving orders and returns, read billing, and manage webhooks. A sandbox account cannot connect: this connects to production.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.shipbob.com/connect/authorize', tokenUrl: 'https://auth.shipbob.com/connect/token', authorizeParams: { response_type: 'code', response_mode: 'form_post' }, help: 'Install the app as your ShipBob account\'s root user; ShipBob may ask you to name the integration. ShipBob returns your approval as a POST to the app\'s own redirect address, not in the address bar. Approving lets the app read your channels, orders, products, inventory, fulfillment locations and returns, including each order\'s recipient name, email, phone and address, gift message and shipments with tracking links, and what ShipBob charges for each return. It keeps that access while you are away (offline access: its refresh lasts 30 days and is renewed each time it is used). A sandbox account cannot connect: this connects to production.' }, { kind: 'key' }],
  scopes: { default: ['channels_read', 'orders_read', 'products_read', 'inventory_read', 'locations_read', 'returns_read', 'offline_access'] },
  revoke: { client: { url: 'https://auth.shipbob.com/connect/revocation', token: ['refresh', 'access'], body: { token: '{token}' }, clientAuth: 'basic' } },
  http: { baseUrl: 'https://api.shipbob.com/2026-07', retry: { wait: { header: 'x-retry-after', unit: 's' } } },
  identify: { request: { path: '/channel' } },
  errors: { detail: 'error' },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  operations: {
    'orders.list': { docs: `${ref}/orders/get-orders`, path: '/order', params: { Page: { in: 'query', type: 'integer', description: 'The page of orders to get.' }, Limit: { in: 'query', type: 'integer', description: 'Orders a page.' }, SortOrder: { in: 'query', type: 'string', enum: ['Newest', 'Oldest'] }, StartDate: date, EndDate: date, LastUpdateStartDate: date, LastUpdateEndDate: date }, result: [order] },
    'orders.get': { docs: `${ref}/orders/get-order`, path: '/order/{orderId}', notFound: 'null', params: { orderId: pathInt }, result: order },
    'products.list': { docs: `${ref}/products/get-products`, path: '/product', params: { ...pageSize, Search: { in: 'query', type: 'string', description: 'Matches a name, SKU, inventory id or product id.' } }, result: { 'items?': [product] } },
    'products.get': { docs: `${ref}/products/get-product`, path: '/product/{productId}', notFound: 'null', params: { productId: pathInt }, result: product },
    'inventory.list': { docs: `${ref}/inventory/get-all-inventory-levels`, path: '/inventory-level', paging: 'next', records: 'items', params: { ...pageSize, IsActive: queryBool }, result: { 'items?': [{ inventory_id: 'integer', 'name?': 'string', 'sku?': 'string', 'total_on_hand_quantity?': 'integer', 'total_fulfillable_quantity?': 'integer', 'total_committed_quantity?': 'integer', 'total_sellable_quantity?': 'integer', 'total_backordered_quantity?': 'integer' }] } },
    'locations.list': { docs: `${ref}/locations/get-locations`, path: '/location', params: { IncludeInactive: queryBool, AccessGranted: queryBool }, result: [{ id: 'integer', 'name?': 'string', 'abbreviation?': 'string', 'timezone?': 'string', 'is_active?': 'boolean', 'access_granted?': 'boolean' }] },
    'returns.list': { docs: `${ref}/returns/get-return-orders`, path: '/return', paging: 'next', records: 'items', params: { Status: { in: 'query', type: 'string', description: 'Statuses, comma-separated (AwaitingArrival, Arrived, Processing, Completed, Cancelled).' }, StartDate: date, EndDate: date, Limit: { in: 'query', type: 'integer', description: 'Returns a page.' } }, result: { 'items?': [returned] } },
    'returns.get': { docs: `${ref}/returns/get-return-order`, path: '/return/{id}', notFound: 'null', params: { id: pathInt }, result: returned },
  },
});
