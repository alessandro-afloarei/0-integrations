import { defineProvider } from '../catalogue.js';

/** Shippo: OAuth 2 for partners, whose client Shippo issues after a partner request to its sales team; its one scope,
 * `*`, reaches the whole account. Then the account's own key. No endpoint names the account: no account id. Orders
 * also carry `to_address`, `from_address`, `notes`, `object_owner`, shipments `address_to`, `address_from`,
 * `address_return`, `rates`, carrier accounts `account_id`, `parameters`: the entry declares none. */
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
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Shippo account: Shippo\'s terms keep an account to its own internal use, and a platform whose users connect their own Shippo accounts uses OAuth 2, the first way to connect. Create it under API Configuration, Developer keys, in the Shippo portal: a live key (shippo_live_) reads your live data, a test key (shippo_test_) only test data. No Shippo page says a key can be narrowed: it gives direct access to your Shippo account, so a live key can also buy labels and batches charged to your account (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage addresses, webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns. Shippo shows a key once; delete it in the portal to end it.' }],
  // The access token "never expires" and has no refresh.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://goshippo.com/oauth/authorize', tokenUrl: 'https://goshippo.com/oauth/access_token',
    authorizeParams: { response_type: 'code' },
    help: 'Shippo gives an app its client only after a partner request to its sales team, with every callback URL registered in advance. You may be asked to register or sign in to a Shippo account and to add billing details. Its only scope gives the app full access to your Shippo account: it can also buy labels and batches (a label linked to an order can email its recipient tracking updates), request label refunds, schedule pickups, register tracking that costs per tracking number, and manage webhooks and carrier accounts; on a Platform account it also creates and acts for the Managed Shippo Accounts it owns.' },
  // The terms keep the account to "your own internal, personal, use", and Shippo names OAuth for a platform's users:
  // https://privacy.goshippo.com/policies?name=terms-of-use
  { kind: 'key', send: { header: 'authorization', value: 'ShippoToken {apiKey}' } }],
  scopes: { default: ['*'] },
  // No revoke: its OAuth page documents none an app can call: https://docs.goshippo.com/o-auth-integrations/o-auth
  // "All API requests made on behalf of another Shippo user require API version 2018-02-08 or higher". Limits are per
  // minute and a 429 says no wait: https://docs.goshippo.com/api-concepts/rate-limits
  http: { baseUrl: 'https://api.goshippo.com', headers: { 'shippo-api-version': '2018-02-08' }, retry: { defaultWaitMs: 60000 } },
  // No read names the account: a credential check on one carrier account.
  identify: { request: { path: '/carrier_accounts', query: { results: '1' } } },
  // HMAC is set up by Shippo's solutions team on request, its secret theirs; the signed `t` is checked against no
  // window, and no delivery id is documented: https://docs.goshippo.com/tracking/webhook-security.md (the header's
  // name: https://docs.goshippo.com/automations/automations.md)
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
