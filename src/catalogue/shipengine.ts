import { defineProvider } from '../catalogue.js';

/** ShipStation API, formerly ShipEngine (API v1): an API key, every key of a kind reaching all of the account's data;
 * no endpoint names the account, so a connection has no account id. Shipments also carry `ship_to`, `ship_from` and
 * `return_to`, carriers `account_number` and `balance`, warehouses their addresses: the entry declares none. Webhooks
 * are RSA-signed with a published key set: https://docs.shipstation.com/apis/shipengine/docs/guides/webhooks.md */
const hosts = ['api.shipengine.com', 'api.eu.shipengine.com'] as const;
const shipment = { shipment_id: 'string', shipment_status: 'string', 'carrier_id?': 'string', 'service_code?': 'string',
  'warehouse_id?': 'string', 'shipment_number?': 'string', created_at: 'string', modified_at: 'string' } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: '25 by default.' } } as const;
const ref = 'https://docs.shipstation.com/apis/shipengine/openapi';

export const shipengine = defineProvider({
  id: 'shipengine', name: 'ShipStation API (ShipEngine)', docs: 'https://docs.shipstation.com/apis/shipengine/docs/guides/auth',
  categories: ['ecommerce'],
  // Its API terms keep a key to "your API Application" ("prevent and discourage other API Applications from using your
  // credentials"): https://www.shipstation.com/terms-of-service/ (ShipStation API, API Terms of Service, 5.b).
  fields: [{ name: 'host', title: 'API host', choices: hosts, default: 'api.shipengine.com',
    help: 'The host your account\'s calls go to: api.shipengine.com, or api.eu.shipengine.com.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own ShipStation API account: its API terms keep a key to the account holder\'s own application. A production API key from the ShipStation API dashboard (formerly ShipEngine), Production environment; a key starting TEST_ is a sandbox key, for testing without real costs. Every key reaches all of the account\'s data: it can also buy labels, postage and freight shipments, void labels for a refund, add funds to carriers and to Shipsurance insurance, schedule pickups, connect and disconnect carrier accounts, cancel shipments, delete warehouses, add webhooks that send the account\'s data to any address, and make the calls the plan meters (rates, address validation, tracking).' }],
  auth: [{ kind: 'key', send: { header: 'api-key' } }],
  // 200 requests a minute (the sandbox 20); a 429 carries `Retry-After` in seconds:
  // https://docs.shipstation.com/apis/shipengine/docs/guides/rate-limits
  http: { baseUrl: 'https://{host}/v1', host: hosts, retry: {} },
  // https://docs.shipstation.com/apis/shipengine/docs/guides/errors
  errors: { detail: 'errors.0.error_code' },
  // No read names the account: a credential check on its settings.
  identify: { request: { path: '/account/settings' } },
  // Pages count from 1; "If set to a number that's greater than the number of pages of results, an empty page is
  // returned".
  paging: { shipments: { kind: 'page', send: { query: 'page' }, list: 'shipments' },
    carriers: { kind: 'page', send: { query: 'page' }, list: 'carriers' } },
  // Every webhook signs the timestamp header's value, a period and the raw body (RSA-SHA256, base64); the timestamp
  // is checked within 5 minutes either way. The key is the one whose `kid` is the delivery's key id, in the key set the
  // page names: https://api.shipengine.com/jwks (named as an API host; the library never requests it). Fetch that set
  // yourself, keep it, pass it as the secret, and fetch it again when a delivery names a key id it lacks: "ShipStation
  // may periodically rotate our signing keys", and a new key is in the set before it signs. The page names no other
  // set for accounts on api.eu.shipengine.com. Only a freight tracking event carries an id: its `data.event_id` is the
  // delivery id ("a redelivered webhook carries the same value"); every other event has none.
  webhook: { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256',
    signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' },
    keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments/list_shipments`, path: '/shipments', paging: 'shipments', records: 'shipments',
      params: { shipment_status: { in: 'query', type: 'string', enum: ['pending', 'processing', 'label_purchased', 'cancelled'] },
        created_at_start: { in: 'query', type: 'string', description: 'Created at or after this ISO 8601 time.' },
        created_at_end: { in: 'query', type: 'string', description: 'Created at or before this ISO 8601 time.' },
        modified_at_start: { in: 'query', type: 'string' }, modified_at_end: { in: 'query', type: 'string' },
        sort_by: { in: 'query', type: 'string', enum: ['modified_at', 'created_at'] }, ...pageSize },
      result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/get_shipment_by_id`, path: '/shipments/{shipment_id}', notFound: 'null',
      params: { shipment_id: { in: 'path', type: 'string', required: true } }, result: shipment },
    'carriers.list': { docs: `${ref}/carriers/list_carriers`, path: '/carriers', paging: 'carriers', records: 'carriers',
      params: pageSize,
      result: { carriers: [{ carrier_id: 'string', 'carrier_code?': 'string', 'nickname?': 'string', 'friendly_name?': 'string',
        'primary?': 'boolean', 'connection_status?': 'string', 'disabled_by_billing_plan?': 'boolean' }] } },
    'warehouses.list': { docs: `${ref}/warehouses/list_warehouses`, path: '/warehouses', records: 'warehouses',
      result: { warehouses: [{ warehouse_id: 'string', 'name?': 'string', 'is_default?': 'boolean', 'created_at?': 'string' }] } },
  },
});
