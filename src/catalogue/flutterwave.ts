import { defineProvider } from '../catalogue.js';

/** Flutterwave v4: the account's client ID and secret buy a 10-minute token from one token URL for both environments;
 * calls go to the base of the one the credentials belong to: https://developer.flutterwave.com/v4/docs/environments.
 * A 429: https://developer.flutterwave.com/docs/rate-limit. A webhook is the base64 HMAC-SHA256 of the raw body in
 * `flutterwave-signature`, its timestamp not checked: https://developer.flutterwave.com/v4/docs/webhooks */
const hosts = ['f4bexperience.flutterwave.com', 'developersandbox-api.flutterwave.com'] as const;
const name = { 'first?': 'string', 'middle?': 'string', 'last?': 'string' } as const;
const phone = { country_code: 'string', number: 'string' } as const;
const address = { city: 'string', country: 'string', line1: 'string', 'line2?': 'string', postal_code: 'string', state: 'string' } as const;
const customer = { id: 'string', 'email?': 'string', 'name?': name, 'phone?': phone, 'address?': address, 'created_datetime?': 'string' } as const;
const charge = { id: 'string', 'amount?': 'number', 'currency?': 'string', 'status?': 'string', 'customer_id?': 'string',
  'reference?': 'string', 'description?': 'string', 'created_datetime?': 'string' } as const;
const refund = { id: 'string', 'amount_refunded?': 'number', 'status?': 'string', 'reason?': 'string', 'charge_id?': 'string',
  'created_datetime?': 'string' } as const;
const settlement = { id: 'string', 'net_amount?': 'number', 'gross_amount?': 'number', 'currency?': 'string', 'status?': 'string',
  'due_datetime?': 'string', 'created_datetime?': 'string' } as const;
const size = { size: { in: 'query', type: 'integer', description: '10 by default.' } } as const;
const range = { from: { in: 'query', type: 'string', description: 'ISO 8601; with `to`.' },
  to: { in: 'query', type: 'string', description: 'ISO 8601; with `from`.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developer.flutterwave.com/v4/api';

export const flutterwave = defineProvider({
  id: 'flutterwave', name: 'Flutterwave', docs: 'https://developer.flutterwave.com/v4/docs/authentication',
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'f4bexperience.flutterwave.com',
    help: 'Production, or the sandbox for testing: each has its own client ID and secret.' },
  { name: 'clientId', title: 'Client ID', help: 'Your v4 API credentials, under Settings, then API Keys.' },
  { name: 'clientSecret', title: 'Client secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token',
    body: { client_id: '{clientId}', client_secret: '{clientSecret}', grant_type: 'client_credentials' } } }],
  http: { baseUrl: 'https://{apiHost}', host: hosts, retry: {} },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/customers', query: { size: '1' } } },
  // Pages count from 1 ("The most recent data entry is on page 1"); each walk ends at `meta.page_info.total_pages`.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.page_info.total_pages' } } },
  webhook: { kind: 'hmac', header: 'flutterwave-signature', encoding: 'base64' },
  operations: {
    'customers.list': { docs: `${ref}/customer/customers_list`, path: '/customers', paging: 'page', records: 'data',
      params: size, result: { data: [customer] } },
    'customers.search': { docs: `${ref}/customer/customers_search`, method: 'POST', kind: 'read', path: '/customers/search',
      paging: 'page', records: 'data',
      params: { email: { in: 'body', type: 'string', required: true }, ...size },
      result: { data: [customer] } },
    'customers.get': { docs: `${ref}/customer/customers_get`, path: '/customers/{id}', params: id, result: { data: customer } },
    // Creates a customer record with contact and address fields only: it charges nothing and sends nothing. A request
    // repeated with the same key answers the first request's result.
    'customers.create': { docs: `${ref}/customer/customers_create`, method: 'POST', path: '/customers', kind: 'write',
      params: { 'x-idempotency-key': { in: 'header', type: 'string', required: true,
        description: '12 to 255 letters and digits, unique per request.' },
      email: { in: 'body', type: 'string', required: true }, name: { in: 'body', type: name }, phone: { in: 'body', type: phone },
      address: { in: 'body', type: address } },
      result: { data: customer } },
    'charges.list': { docs: `${ref}/charges/charges_list`, path: '/charges', paging: 'page', records: 'data',
      params: { customer_id: { in: 'query', type: 'string' }, reference: { in: 'query', type: 'string' }, ...range, ...size },
      result: { data: [charge] } },
    'charges.get': { docs: `${ref}/charges/charges_get`, path: '/charges/{id}', params: id, result: { data: charge } },
    'refunds.list': { docs: `${ref}/refunds/refunds_list`, path: '/refunds', paging: 'page', records: 'data',
      params: { ...range, ...size }, result: { data: [refund] } },
    'refunds.get': { docs: `${ref}/refunds/refunds_get`, path: '/refunds/{id}', params: id, result: { data: refund } },
    'settlements.list': { docs: `${ref}/settlement/settlement_list`, path: '/settlements', paging: 'page', records: 'data',
      params: { ...range, ...size }, result: { data: [settlement] } },
    'settlements.get': { docs: `${ref}/settlement/settlement_get`, path: '/settlements/{id}', params: id,
      result: { data: settlement } },
  },
});
