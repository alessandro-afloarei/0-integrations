import { defineProvider } from '../catalogue.js';

/** AfterShip Tracking: OAuth 2 for apps in AfterShip's Partner Program, then the key, for the account's own use alone
 * (https://www.aftership.com/terms/api, 3.2). A connection has no account id. Trackings also carry `customers` (names,
 * emails, phones), `subscribed_emails`, `subscribed_smses`, `signed_by`, places and tracking links: none declared.
 * A 429 names its reset in Unix seconds: https://www.aftership.com/docs/tracking/quickstart/rate-limit */
const ref = 'https://www.aftership.com/docs/tracking';
const tracking = { id: 'string', 'tracking_number?': 'string', 'slug?': 'string', 'tag?': 'string', 'subtag?': 'string',
  'order_id?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const time = { in: 'query', type: 'string', description: 'A time with its offset, as 2013-03-15T16:41:56+08:00.' } as const;

export const aftership = defineProvider({
  id: 'aftership', name: 'AfterShip', docs: `${ref}/quickstart/authentication`,
  categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own AfterShip account: AfterShip\'s API agreement says a key is not shared with a third party, so an app for other accounts connects with OAuth 2. Make it under API keys in AfterShip; the plain key is enough (no AES or RSA signing). No AfterShip page says a key can be narrowed: expect it to reach the whole Tracking API, so it can also create, change, retrack, complete and delete trackings (a new tracking can email and text its buyer), detect couriers, predict delivery dates, and add, change and delete carrier connections. AfterShip\'s pricing lists the API from its Premium plan up ("Full analytics, API and webhooks"), not in Essentials.' }],
  // AfterShip begins an install at the app's App URL; the app then sends the merchant to the authorize URL itself. The
  // callback carries an `hmac` the app should check with its API secret; the engine does not: the `state` and the
  // client secret on the exchange stand for it. The access token lasts 30 days, the refresh token 90:
  // https://www.aftership.com/docs/tracking/quickstart/authentication/oauth/getting-started
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://apps.aftership.com/oauth/authorize', tokenUrl: 'https://apps.aftership.com/oauth/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', product: 'aftership' }, send: { header: 'as-access-token' },
    help: 'AfterShip gives OAuth access to apps in its Partner Program, which merchants install from its App Store. Approving lets the app read your trackings, with each shipment\'s customer names, emails and phone numbers, and AfterShip\'s list of couriers.' },
  { kind: 'key', send: { header: 'as-api-key' } }],
  // https://www.aftership.com/docs/tracking/quickstart/authentication/oauth/available-scopes
  scopes: { default: ['aftership:tracking:read', 'aftership:courier:read'] },
  // No revoke: its OAuth page documents none an app can call: https://www.aftership.com/docs/tracking/quickstart/authentication/oauth/getting-started
  // The version is in the path (2026-07, supported until 2029-07-12):
  // https://www.aftership.com/docs/tracking/quickstart/versioning
  http: { baseUrl: 'https://api.aftership.com/tracking/2026-07', headers: { 'content-type': 'application/json' },
    retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  identify: { request: { path: '/trackings', query: { limit: '1' } } },
  // https://www.aftership.com/docs/tracking/quickstart/request-errors
  errors: { detail: 'meta.code' },
  // A tracking update's `event_id` is a UUID "to uniquely identify the webhook event":
  // https://www.aftership.com/docs/tracking/webhook/webhook-specifications
  webhook: { kind: 'hmac', header: 'aftership-hmac-sha256', encoding: 'base64', deliveryId: { body: ['event_id'] } },
  paging: { cursor: { kind: 'cursor', next: 'data.pagination.next_cursor', more: 'data.pagination.has_next_page', send: { query: 'cursor' } } },
  operations: {
    'trackings.list': { docs: `${ref}/jh865r66gc6hi-get-trackings`, path: '/trackings', paging: 'cursor', records: 'data.trackings',
      params: { limit: { in: 'query', type: 'integer', description: 'Trackings a page: 100 by default, at most 200.' },
        tag: { in: 'query', type: 'string', enum: ['Pending', 'InfoReceived', 'InTransit', 'OutForDelivery', 'AttemptFail', 'Delivered',
          'AvailableForPickup', 'Exception', 'Expired'] },
        slug: { in: 'query', type: 'string', description: 'Courier codes, comma-separated (dhl,ups,usps).' },
        tracking_numbers: { in: 'query', type: 'string', description: 'Up to 50 tracking numbers, comma-separated.' },
        order_id: { in: 'query', type: 'string', description: 'Order ids, comma-separated.' },
        created_at_min: time, created_at_max: time, updated_at_min: time, updated_at_max: time },
      result: { data: { trackings: [tracking] } } },
    'trackings.get': { docs: `${ref}/bcb1azgtk9n6r-get-a-tracking-by-id`, path: '/trackings/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { data: tracking } },
    'couriers.list': { docs: `${ref}/ukw8ouy82dp1k-get-couriers`, path: '/couriers',
      params: { active: { in: 'query', type: 'boolean', description: 'Only the couriers the account has activated.' },
        slug: { in: 'query', type: 'string', description: 'Courier codes, comma-separated.' } },
      result: { data: { couriers: [{ slug: 'string', 'name?': 'string', 'other_name?': 'string', 'default_language?': 'string',
        'required_fields?': ['string'] }] } } },
  },
});
