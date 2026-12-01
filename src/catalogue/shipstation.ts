import { defineProvider } from '../catalogue.js';

/** ShipStation (API V2), a ShipStation platform account: its one V2 key, full access to the account; no endpoint names
 * the account, so a connection has no account id. Shipments also carry `ship_to`, `ship_from`, `return_to` and the
 * buyer's notes, carriers `account_number` and `balance`, warehouses their addresses: the entry declares none. Webhooks
 * are RSA-signed with a published key set: https://docs.shipstation.com/apis/docs/guides/webhooks-validation.md */
const shipment = { shipment_id: 'string', shipment_status: 'string', 'carrier_id?': 'string', 'service_code?': 'string',
  'store_id?': 'string', 'shipment_number?': 'string', created_at: 'string', modified_at: 'string' } as const;
const product = { product_id: 'integer', 'sku?': 'string', 'name?': 'string', 'active?': 'boolean', 'product_type?': 'string',
  'price?': { 'currency?': 'string', 'amount?': 'number' }, 'create_date?': 'string', 'modify_date?': 'string' } as const;
const pageSize = { in: 'query', type: 'integer', description: 'Records per page.' } as const;
const ref = 'https://docs.shipstation.com/apis/openapi';

export const shipstation = defineProvider({
  id: 'shipstation', name: 'ShipStation', docs: 'https://docs.shipstation.com/authentication',
  categories: ['ecommerce'],
  // The terms' "Developer credentials may not be embedded in open source projects" binds an app's own credentials: the
  // library holds none (https://www.shipstation.com/terms-of-service/, 6. API TERMS). V2 reads: Standard and Premium.
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'The ShipStation V2 API key from Settings, API Settings (shown once; one V2 key at a time), on the Standard or Premium plan: Free and Starter include no API access. It has full access to the account: it can also buy labels, postage and freight shipments, void labels (a void asks the carrier for a refund), schedule pickups, create, change, hold and cancel shipments, create fulfillments that notify customers and marketplaces, change products, stock, purchase orders and suppliers, and add webhooks that send the account\'s data to any address.' }],
  auth: [{ kind: 'key', send: { header: 'api-key' } }],
  // 200 requests a minute by default; a 429 carries `Retry-After` in seconds: https://docs.shipstation.com/rate-limits
  http: { baseUrl: 'https://api.shipstation.com/v2', retry: {} },
  errors: { detail: 'errors.0.error_code' },
  // No read names the account (account settings is closed to ShipStation plans): a credential check on the warehouses.
  identify: { request: { path: '/warehouses' } },
  // Pages count from 1. Shipments and carriers: "If set to a number that's greater than the number of pages of results,
  // an empty page is returned"; products state no end. Inventory takes no page number: it follows `links.next.href`.
  paging: { shipments: { kind: 'page', send: { query: 'page' }, list: 'shipments' },
    carriers: { kind: 'page', send: { query: 'page' }, list: 'carriers' },
    products: { kind: 'page', send: { query: 'page' }, list: 'products' },
    next: { kind: 'nextUrl', next: 'links.next.href' } },
  // Every webhook signs the timestamp header's value, a period and the raw body (RSA-SHA256, base64); the timestamp
  // is checked within 5 minutes either way. The key is the one whose `kid` is the delivery's key id, in the key set the
  // page names: https://api.shipengine.com/jwks (named as an API host; the library never requests it). Fetch that set
  // yourself, keep it, pass it as the secret, and fetch it again when a delivery names a key id it lacks: "ShipStation
  // may periodically rotate our signing keys", and a new key is in the set before it signs. Only a freight tracking
  // event carries an id: its `data.event_id` is the delivery id ("a redelivered webhook carries the same value"); every
  // other event has none.
  webhook: { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256',
    signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' },
    keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments/list_shipments`, path: '/shipments', paging: 'shipments', records: 'shipments',
      params: { shipment_status: { in: 'query', type: 'string', enum: ['pending', 'processing', 'label_purchased', 'cancelled'] },
        store_id: { in: 'query', type: 'string' },
        created_at_start: { in: 'query', type: 'string', description: 'Created at or after this ISO 8601 time.' },
        created_at_end: { in: 'query', type: 'string', description: 'Created at or before this ISO 8601 time.' },
        modified_at_start: { in: 'query', type: 'string' }, modified_at_end: { in: 'query', type: 'string' },
        sort_by: { in: 'query', type: 'string', enum: ['modified_at', 'created_at'] },
        page_size: { ...pageSize, description: '25 by default.' } },
      result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/get_shipment_by_id`, path: '/shipments/{shipment_id}', notFound: 'null',
      params: { shipment_id: { in: 'path', type: 'string', required: true } }, result: shipment },
    'carriers.list': { docs: `${ref}/carriers/list_carriers`, path: '/carriers', paging: 'carriers', records: 'carriers',
      params: { page_size: { ...pageSize, description: '25 by default.' } },
      result: { carriers: [{ carrier_id: 'string', 'carrier_code?': 'string', 'nickname?': 'string', 'friendly_name?': 'string',
        'primary?': 'boolean', 'connection_status?': 'string', 'disabled_by_billing_plan?': 'boolean' }] } },
    'warehouses.list': { docs: `${ref}/warehouses/list_warehouses`, path: '/warehouses', records: 'warehouses',
      result: { warehouses: [{ warehouse_id: 'string', 'name?': 'string', 'is_default?': 'boolean', 'created_at?': 'string' }] } },
    'inventory.list': { docs: `${ref}/inventory/getinventorylevels`, path: '/inventory', paging: 'next', records: 'inventory',
      params: { sku: { in: 'query', type: 'string' }, inventory_warehouse_id: { in: 'query', type: 'string' },
        inventory_location_id: { in: 'query', type: 'string' }, page_size: pageSize },
      result: { 'inventory?': [{ 'sku?': 'string', 'on_hand?': 'integer', 'allocated?': 'integer', 'available?': 'integer',
        'inventory_warehouse_id?': 'string', 'inventory_location_id?': 'string' }] } },
    'products.list': { docs: `${ref}/products/listproducts`, path: '/products', paging: 'products', records: 'products',
      params: { sku: { in: 'query', type: 'string' }, active: { in: 'query', type: 'boolean' },
        page_size: { ...pageSize, description: '100 by default.' } },
      result: { products: [product] } },
    'products.get': { docs: `${ref}/products/getproduct`, path: '/products/{product_id}', notFound: 'null',
      params: { product_id: { in: 'path', type: 'integer', required: true } }, result: product },
  },
});
