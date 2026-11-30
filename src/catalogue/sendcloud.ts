import { defineProvider } from '../catalogue.js';

/** Sendcloud (API v3): an API integration's Public and Secret keys, over Basic or exchanged for a one-hour token; both
 * reach the same integration. Orders also carry `customer_details`, `billing_address`, `shipping_address` and
 * `service_point_details` (its coordinates), shipments `to_address`, `from_address`, `announced_by` and each parcel's
 * `tracking_url` and `documents`: the entry declares none. */
const order = { id: 'string', order_id: 'string', order_number: 'string', 'created_at?': 'string', 'modified_at?': 'string',
  order_details: { 'integration?': { 'id?': 'integer' }, status: { code: 'string' }, order_created_at: 'string' },
  'payment_details?': { 'total_price?': { 'value?': 'number', 'currency?': 'string' }, 'status?': { 'code?': 'string' } } } as const;
const shipment = { id: 'string', 'order_number?': 'string', 'external_reference_id?': 'string', 'brand_id?': 'integer',
  'carrier?': { 'code?': 'string', 'name?': 'string' }, 'total_order_price?': { 'value?': 'string', 'currency?': 'string' },
  'parcels?': [{ 'id?': 'integer', 'status?': { 'code?': 'string', 'message?': 'string' }, 'tracking_number?': 'string',
    'announced_at?': 'string' }] } as const;
const ref = 'https://sendcloud.dev/api/v3';

export const sendcloud = defineProvider({
  id: 'sendcloud', name: 'Sendcloud', docs: 'https://sendcloud.dev/docs/getting-started/authentication',
  categories: ['ecommerce'],
  // The terms keep "the login codes provided by Sendcloud" confidential, disclosed to third parties "only insofar as
  // this is necessary for performing their work" (https://www.sendcloud.com/terms-conditions/, 8.1 and 8.3).
  fields: [{ name: 'publicKey', title: 'Public key' }, { name: 'secretKey', title: 'Secret key', secret: true,
    help: 'The Public and Secret keys of a Sendcloud API integration: Settings, Integrations, Sendcloud API, Connect. Over Basic they reach everything the integration may do: they can also create, announce and cancel shipments (announcing creates the label you pay for), import and process orders, manage the product catalog, create returns, schedule pickups, manage tracking notifications and the tracking page, configure carriers and contracts, manage shipping rules, warehouses and brands, connect and manage integrations, create event subscriptions, read invoices, and change organization settings. An integration set to Use OAuth2 authentication refuses them: use the token sign-in.' }],
  auth: [{ kind: 'key', send: { basic: ['{publicKey}', '{secretKey}'] } },
  // The token request's own reference: scope "Must be set to `api`, which grants access to the Sendcloud API"; its
  // scopes page names narrower scopes that reference does not take: https://sendcloud.dev/api/v3/oauth2/token.md
  { kind: 'token', request: { url: 'https://account.sendcloud.com/oauth2/token', basic: ['{publicKey}', '{secretKey}'],
    body: { grant_type: 'client_credentials', scope: 'api' } },
  fields: [{ name: 'publicKey', title: 'Public key' }, { name: 'secretKey', title: 'Secret key', secret: true,
    help: 'The same integration\'s Public and Secret keys, exchanged for a one-hour token whose scope, api, grants access to the Sendcloud API: everything the keys reach over Basic. The sign-in for an integration set to Use OAuth2 authentication.' }] }],
  // 1,000 GET requests a minute, then a 429 that states no wait:
  // https://sendcloud.dev/docs/getting-started/rate-limits.md
  http: { baseUrl: 'https://panel.sendcloud.sc', retry: { defaultWaitMs: 60000 } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/api/v3/organization' }, id: 'data.id', name: 'data.name' },
  // HMAC-SHA256 of the raw body, hex, keyed with the Secret Key or the Webhook Signature Key by integration type, and
  // scoped to its integration; no delivery id is documented: https://sendcloud.dev/api/v3/webhooks/index.md
  webhook: { kind: 'hmac', header: 'sendcloud-signature' },
  // The next page is the `Link` header's `rel="next"`; its sample names `/v3/…` where the base is `/api/v3`, so the
  // base is the host: https://sendcloud.dev/api/v3/pagination.md
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'orders.list': { docs: `${ref}/orders/retrieve-a-list-of-orders`, path: '/api/v3/orders', paging: 'link', records: 'data',
      params: { integration: { in: 'query', type: 'string', description: 'Integration ids, comma-separated.' },
        status: { in: 'query', type: 'string', description: 'An order status, such as unshipped.' },
        order_created_at_min: { in: 'query', type: 'string', description: 'Created on or after this date.' },
        order_created_at_max: { in: 'query', type: 'string', description: 'Created on or before this date.' },
        order_updated_at_min: { in: 'query', type: 'string' }, order_updated_at_max: { in: 'query', type: 'string' },
        page_size: { in: 'query', type: 'number', description: '100 by default.' } },
      result: { data: [order] } },
    'orders.get': { docs: `${ref}/orders/retrieve-an-order`, path: '/api/v3/orders/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true, description: 'The Sendcloud order id.' } },
      result: { data: order } },
    'shipments.list': { docs: `${ref}/shipments/retrieve-shipments`, path: '/api/v3/shipments', paging: 'link', records: 'data',
      params: { order_number: { in: 'query', type: 'string' }, integration_id: { in: 'query', type: 'string' },
        updated_after: { in: 'query', type: 'string', description: 'Updated after this ISO 8601 time.' },
        updated_before: { in: 'query', type: 'string', description: 'Updated before this ISO 8601 time.' },
        page_size: { in: 'query', type: 'integer', description: '40 by default.' } },
      result: { data: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/retrieve-a-shipment`, path: '/api/v3/shipments/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { data: shipment } },
  },
});
