import { defineProvider } from '../catalogue.js';

/** Shippo: OAuth 2 for partners, whose client Shippo issues after a partner request to its sales team; its one scope,
 * `*`, reaches the whole account. No endpoint names the account, so a connection has no account id. Orders also carry
 * `to_address`, `from_address`, `notes` and `object_owner`, shipments `address_to`, `address_from`, `address_return`
 * and `rates`, carrier accounts `account_id` and `parameters`: the entry declares none. */
const order = { object_id: 'string', 'order_number?': 'string', 'order_status?': 'string', placed_at: 'string',
  'currency?': 'string', 'total_price?': 'string', 'shop_app?': 'string',
  'line_items?': [{ 'object_id?': 'string', 'title?': 'string', 'sku?': 'string', 'quantity?': 'integer', 'total_price?': 'string' }] } as const;
const shipment = { object_id: 'string', status: 'string', object_created: 'string', 'object_updated?': 'string',
  'shipment_date?': 'string', 'carrier_accounts?': ['string'], 'test?': 'boolean' } as const;
const results = { results: { in: 'query', type: 'integer', description: 'Records per page: 25 by default, at most 100.' } } as const;
const ref = 'https://docs.goshippo.com/api-reference';

export const shippo = defineProvider({
  id: 'shippo', name: 'Shippo', docs: 'https://docs.goshippo.com/o-auth-integrations/o-auth',
  categories: ['ecommerce'],
  // The access token "never expires" and has no refresh; the terms (https://goshippo.com/terms) render no text to read.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://goshippo.com/oauth/authorize', tokenUrl: 'https://goshippo.com/oauth/access_token',
    authorizeParams: { response_type: 'code' },
    help: 'Shippo gives an app its client only after a partner request to its sales team, with every callback URL registered in advance. You may be asked to register or sign in to a Shippo account and to add billing details. Its only scope gives the app full access to your Shippo account: it can also buy labels and batches (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage webhooks and carrier accounts.' }],
  scopes: { default: ['*'] },
  // "All API requests made on behalf of another Shippo user require API version 2018-02-08 or higher". Limits are per
  // minute and a 429 says no wait: https://docs.goshippo.com/api-concepts/rate-limits
  http: { baseUrl: 'https://api.goshippo.com', headers: { 'shippo-api-version': '2018-02-08' }, retry: { defaultWaitMs: 60000 } },
  // No read names the account: a credential check on one carrier account.
  identify: { request: { path: '/carrier_accounts', query: { results: '1' } } },
  // HMAC is set up by Shippo's solutions team on request, its secret theirs; the signed `t` is checked against no window,
  // and no delivery id is documented: https://docs.goshippo.com/tracking/webhook-security.md (the header's name:
  // https://docs.goshippo.com/automations/automations.md)
  webhook: { kind: 'hmac', header: 'shippo-auth-signature', signed: '{timestamp}.{body}', part: 'v1',
    timestamp: { part: 't', unchecked: true } },
  // `next` is the next page's full URL, null on the last: https://docs.goshippo.com/api-concepts/filtering
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  operations: {
    'orders.list': { docs: `${ref}/orders/list-all-orders`, path: '/orders', paging: 'next', records: 'results',
      params: { 'order_status[]': { in: 'query', type: 'string',
        enum: ['UNKNOWN', 'AWAITPAY', 'PAID', 'REFUNDED', 'CANCELLED', 'PARTIALLY_FULFILLED', 'SHIPPED'] },
        start_date: { in: 'query', type: 'string', description: 'Placed after this ISO 8601 UTC time.' },
        end_date: { in: 'query', type: 'string', description: 'Placed before this ISO 8601 UTC time.' }, ...results },
      result: { results: [order] } },
    'orders.get': { docs: `${ref}/orders/retrieve-an-order`, path: '/orders/{OrderId}',
      params: { OrderId: { in: 'path', type: 'string', required: true } }, result: order },
    'shipments.list': { docs: `${ref}/shipments/list-all-shipments`, path: '/shipments', paging: 'next', records: 'results',
      params: { object_created_gte: { in: 'query', type: 'string', description: 'Created at or after this time; a range of 90 days at most.' },
        object_created_lte: { in: 'query', type: 'string', description: 'Created at or before this time.' }, ...results },
      result: { results: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments/retrieve-a-shipment`, path: '/shipments/{ShipmentId}',
      params: { ShipmentId: { in: 'path', type: 'string', required: true } }, result: shipment },
    'carrierAccounts.list': { docs: `${ref}/carrier-accounts/list-all-carrier-accounts`, path: '/carrier_accounts', paging: 'next',
      records: 'results',
      params: { carrier: { in: 'query', type: 'string', description: 'A carrier token, such as usps.' },
        results: { in: 'query', type: 'integer', description: 'Records per page: 5 by default, at most 100.' } },
      result: { results: [{ object_id: 'string', carrier: 'string', 'carrier_name?': 'string', 'active?': 'boolean',
        'is_shippo_account?': 'boolean', 'test?': 'boolean' }] } },
  },
});
