import { defineProvider } from '../catalogue.js';

/** Allegro: a seller's OAuth 2 grant to the app's own client (registered on an account with two-step login; Allegro may
 * ask a partner programme or 100 users for some functions). Each call needs the app's own User-Agent, set by the app:
 * https://developer.allegro.pl/tutorials/informacje-podstawowe-b21569boAI1. Checkout forms also carry `buyer` contact
 * keys, `delivery`, `invoice` and `payment`; the entry declares none of them. */
const price = { amount: 'string', currency: 'string' } as const;
const checkoutForm = { id: 'string', status: 'string', buyer: { id: 'string' }, 'fulfillment?': { 'status?': 'string' },
  summary: { totalToPay: price }, 'marketplace?': { 'id?': 'string' }, 'updatedAt?': 'string' } as const;
const offer = { id: 'string', 'name?': 'string', 'category?': { 'id?': 'string' }, 'sellingMode?': { 'format?': 'string', 'price?': price },
  'stock?': { 'available?': 'integer', 'sold?': 'integer' }, 'publication?': { 'status?': 'string' } } as const;
const ref = 'https://developer.allegro.pl/documentation';

export const allegro = defineProvider({
  id: 'allegro', name: 'Allegro', docs: 'https://developer.allegro.pl/tutorials/uwierzytelnianie-i-autoryzacja-zlq9e75GdIR',
  categories: ['ecommerce'],
  // The token request's Basic is base64(client_id:client_secret) as given. With PKCE the page sends `client_id` in the
  // body instead of the header; the engine sends both. A refresh token is single-use and lasts up to 3 months.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://allegro.pl/auth/oauth/authorize', tokenUrl: 'https://allegro.pl/auth/oauth/token',
    clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' },
    help: 'Sign in with the Allegro account that sells. The grant reads the account\'s profile (login, name, company, extra email addresses, ratings and their statistics); its offers with their events and listing statistics, promotions, offer bundles and forecast fees, and Allegro\'s product catalogue; and its orders and their event log, with buyers\' names, emails, phone numbers, addresses and PESEL numbers, its transaction discount claims, and its shipments\' details, protocols and labels. It changes nothing. A connection unused for 3 months ends.' }],
  scopes: { default: ['allegro:api:profile:read', 'allegro:api:orders:read', 'allegro:api:sale:offers:read'] },
  // No revoke: its OAuth page documents none an app can call: https://developer.allegro.pl/tutorials/uwierzytelnianie-i-autoryzacja-zlq9e75GdIR
  // Over 9,000 requests a minute an app's Client ID is blocked for a minute, with a 429; the 429 states no wait.
  http: { baseUrl: 'https://api.allegro.pl', headers: { accept: 'application/vnd.allegro.public.v1+json' }, retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/me' }, id: 'id', name: 'login' },
  errors: { detail: 'errors.0.code' },
  paging: {
    offers: { kind: 'offset', send: { query: 'offset' }, list: 'offers', total: { entries: 'totalCount' } },
    checkoutForms: { kind: 'offset', send: { query: 'offset' }, list: 'checkoutForms', total: { entries: 'totalCount' } },
  },
  operations: {
    // The seller's orders of the last 12 months, newest bought first; offset and limit together stop at 10,000:
    // https://developer.allegro.pl/tutorials/jak-obslugiwac-zamowienia-GRaj0qyvwtR
    'checkoutForms.list': { docs: `${ref}#operation/getListOfOrdersUsingGET`, path: '/order/checkout-forms', paging: 'checkoutForms',
      records: 'checkoutForms',
      params: { limit: { in: 'query', type: 'integer', description: 'How many orders a page holds, 1 to 100 (100 by default).' } },
      result: { checkoutForms: [checkoutForm] } },
    'checkoutForms.get': { docs: `${ref}#operation/getOrdersDetailsUsingGET`, path: '/order/checkout-forms/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: checkoutForm },
    'offers.list': { docs: `${ref}#operation/searchOffersUsingGET`, path: '/sale/offers', paging: 'offers', records: 'offers',
      params: { limit: { in: 'query', type: 'integer', description: 'How many offers a page holds, 1 to 1000 (20 by default).' } },
      result: { offers: [offer] } },
  },
});
