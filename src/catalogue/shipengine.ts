import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const hosts = ['api.shipengine.com', 'api.eu.shipengine.com'] as const;
const shipment = { shipment_id: 'string', shipment_status: 'string', 'carrier_id?': 'string', 'service_code?': 'string', 'warehouse_id?': 'string', 'shipment_number?': 'string', created_at: 'string', modified_at: 'string' } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: '25 by default.' } } as const;
const ref = 'https://docs.shipstation.com/apis/shipengine/openapi';
export const shipengine = defineProvider({
  id: 'shipengine', name: 'ShipStation API (ShipEngine)', docs: 'https://docs.shipstation.com/apis/shipengine/docs/guides/auth', categories: ['ecommerce'],
  fields: [{ name: 'host', title: 'API host', choices: hosts, default: 'api.shipengine.com', help: 'The host your account\'s calls go to: api.shipengine.com, or api.eu.shipengine.com.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'For your own ShipStation API account: its API terms keep a key to the account holder\'s own application. A production API key from the ShipStation API dashboard (formerly ShipEngine), Production environment; a key starting TEST_ is a sandbox key, for testing without real costs. Every key reaches all of the account\'s data: it can also buy labels, postage and freight shipments, void labels for a refund, add funds to carriers and to Shipsurance insurance, schedule pickups, connect and disconnect carrier accounts, cancel shipments, delete warehouses, add webhooks that send the account\'s data to any address, and make the calls the plan meters (rates, address validation, tracking).' }],
  auth: [{ kind: 'key', send: { header: 'api-key' } }],
  http: { baseUrl: 'https://{host}/v1', host: hosts, retry: {} },
  errors: { detail: 'errors.0.error_code' },
  identify: { request: { path: '/account/settings' } },
  paging: { shipments: { kind: 'page', send: { query: 'page' }, list: 'shipments' }, carriers: { kind: 'page', send: { query: 'page' }, list: 'carriers' } },
  webhook: { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' }, keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments/list_shipments`, path: '/shipments', paging: 'shipments', records: 'shipments', params: { shipment_status: { in: 'query', type: 'string', enum: ['pending', 'processing', 'label_purchased', 'cancelled'] }, created_at_start: { in: 'query', type: 'string', description: 'Created at or after this ISO 8601 time.' }, created_at_end: { in: 'query', type: 'string', description: 'Created at or before this ISO 8601 time.' }, modified_at_start: queryStr, modified_at_end: queryStr, sort_by: { in: 'query', type: 'string', enum: ['modified_at', 'created_at'] }, ...pageSize }, result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/get_shipment_by_id`, path: '/shipments/{shipment_id}', notFound: 'null', params: { shipment_id: pathStr }, result: shipment },
    'carriers.list': { docs: `${ref}/carriers/list_carriers`, path: '/carriers', paging: 'carriers', records: 'carriers', params: pageSize, result: { carriers: [{ carrier_id: 'string', 'carrier_code?': 'string', 'nickname?': 'string', 'friendly_name?': 'string', 'primary?': 'boolean', 'connection_status?': 'string', 'disabled_by_billing_plan?': 'boolean' }] } },
    'warehouses.list': { docs: `${ref}/warehouses/list_warehouses`, path: '/warehouses', records: 'warehouses', result: { warehouses: [{ warehouse_id: 'string', 'name?': 'string', 'is_default?': 'boolean', 'created_at?': 'string' }] } },
  },
});
