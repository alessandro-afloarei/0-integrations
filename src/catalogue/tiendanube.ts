import { defineProvider } from '../catalogue.js';

/** Tiendanube (Nuvemshop): OAuth 2, its token kept until refused and the store's id (`user_id`) saved for every path.
 * Each call sends `User-Agent`, which Tiendanube asks to name the app and a link or an email: an app sets its own.
 * Orders also carry `contact_name`, `contact_email`, `contact_phone`, `contact_identification`, `billing_*`, `token`
 * and `client_details`; the entry declares none. https://nuvemshop.dev/en-US/api/getting-started */
const product = { id: 'integer', 'brand?': 'string', 'published?': 'boolean', 'visibility?': 'string', 'requires_shipping?': 'boolean',
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const order = { id: 'integer', 'status?': 'string', 'payment_status?': 'string', 'total?': 'string', 'currency?': 'string',
  'created_at?': 'string', 'updated_at?': 'string', 'customer?': { 'id?': 'integer' } } as const;
const customer = { id: 'integer', 'name?': 'string', 'email?': 'string', 'phone?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'How many records a page holds, 30 by default, at most 200.' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const ref = 'https://nuvemshop.dev/en-US/api/resources/2026-11';

export const tiendanube = defineProvider({
  id: 'tiendanube', name: 'Tiendanube', docs: 'https://nuvemshop.dev/en-US/api/authentication',
  categories: ['ecommerce'],
  // The app's scopes are set in the Partners Portal, never asked by the authorize URL. A public App Store app goes
  // through Tiendanube's homologation; an app made "For Your Customers" does not. Every app answers the
  // app/store_redact, customer/redact and customers/data_request webhooks: https://nuvemshop.dev/en-US/api/faq
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.tiendanube.com/apps/{clientId}/authorize', tokenUrl: 'https://www.tiendanube.com/apps/authorize/token',
    json: true,
    help: 'The store owner approves the scopes the app set in Tiendanube\'s Partners Portal: read_products, read_orders and read_customers for these reads. Orders show buyers\' names, emails, phones, identification numbers and addresses; customers their names, emails, phones, identification numbers and addresses. The token does not expire: a new connection of the same app to the store, or uninstalling the app, ends it. A public app is listed after Tiendanube\'s homologation.' }],
  scopes: { default: [] },
  save: { userId: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] },
  // No revoke: a token ends only by a new one or the merchant's uninstall ("They become invalid only after you get a new one for the same app and store, or if the user uninstalls that app."): https://nuvemshop.dev/en-US/api/authentication
  http: { baseUrl: 'https://api.tiendanube.com/2026-11/{userId}', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' },
    // The reset is the milliseconds until the bucket empties.
    retry: { wait: { header: 'x-rate-limit-reset', unit: 'ms' } } },
  // The store the token answer names (`user_id`, the store's id): its base needs it before any call.
  identify: { id: ['tokenAnswer.user_id', 'tokenAnswer.store_id'] },
  paging: { link: { kind: 'linkHeader' } },
  // HMAC-SHA256 of the body, hex, keyed by the app's client secret; deliveries carry no id of their own.
  webhook: { kind: 'hmac', header: 'x-linkedstore-hmac-sha256' },
  operations: {
    'products.list': { docs: `${ref}/product`, path: '/products', paging: 'link', params: perPage, result: [product] },
    'products.get': { docs: `${ref}/product`, path: '/products/{id}', params: id, result: product },
    // Order numbers are a number or a string in the page's samples: left out. A query matching more than 10,000
    // orders is refused with an error.
    'orders.list': { docs: `${ref}/order`, path: '/orders', paging: 'link',
      params: { created_at_min: { in: 'query', type: 'string', description: 'Orders created after this ISO 8601 date.' },
        created_at_max: { in: 'query', type: 'string', description: 'Orders created before this ISO 8601 date.' }, ...perPage },
      result: [order] },
    'orders.get': { docs: `${ref}/order`, path: '/orders/{id}', params: id, result: order },
    // Returns personal data: customers' names, emails and phones, behind `read_customers`; `identification` left out.
    'customers.list': { docs: `${ref}/customer`, path: '/customers', paging: 'link', params: perPage, result: [customer] },
    // Returns personal data: a customer's name, email and phone, behind `read_customers`; `identification` left out.
    'customers.get': { docs: `${ref}/customer`, path: '/customers/{id}', params: id, result: customer },
  },
});
