import { defineProvider } from '../catalogue.js';

/** Clover: OAuth 2 (v2, a high-trust app with its secret), in the three regions whose API base its pages state; Clover
 * approves the developer account and an app before it is published in its App Market. The merchant read also holds
 * its owner's `pin` and `unhashedPin`, orders their `customers`, `payments` and `note`; none is declared. Its developer
 * agreement's text is drawn by a script and shows nothing to a plain fetch. A 429 past 16 calls a second per token:
 * https://docs.clover.com/dev/docs/api-usage-rate-limits */
const ref = 'https://docs.clover.com/dev/reference';
const item = { id: 'string', 'name?': 'string', 'sku?': 'string', 'price?': 'integer', 'priceType?': 'string',
  'hidden?': 'boolean', 'available?': 'boolean', 'modifiedTime?': 'integer' } as const;
const order = { id: 'string', 'currency?': 'string', 'total?': 'integer', 'paymentState?': 'string', 'state?': 'string',
  'createdTime?': 'integer', 'modifiedTime?': 'integer' } as const;
const customer = { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'customerSince?': 'integer' } as const;
const limit = { in: 'query', type: 'integer', description: '100 by default, at most 1000.' } as const;
// Each region pairs its sign-in host with its API host, which serves the token, the refresh and the calls:
// https://docs.clover.com/dev/docs/high-trust-app-auth-flow, https://docs.clover.com/dev/docs/making-rest-api-calls
// An app's App ID and secret belong to one region: an app passes the client of the region the merchant chose:
// https://docs.clover.com/dev/docs/multiple-markets
const webHosts = { 'api.clover.com': 'www.clover.com', 'api.eu.clover.com': 'www.eu.clover.com',
  'api.la.clover.com': 'www.la.clover.com' } as const;

export const clover = defineProvider({
  id: 'clover', name: 'Clover', docs: 'https://docs.clover.com/dev/docs/high-trust-app-auth-flow',
  categories: ['ecommerce'],
  fields: [{ name: 'apiHost', title: 'Region', choices: ['api.clover.com', 'api.eu.clover.com', 'api.la.clover.com'], default: 'api.clover.com',
    help: "The merchant's Clover region: North America (api.clover.com), Europe (api.eu.clover.com) or Latin America (api.la.clover.com).",
    hosts: { webHost: webHosts } }],
  // The token request and its refresh are JSON; the answer states the token's end as a Unix time (no `expires_in`),
  // so a token is used until it is refused. A refresh token is single use, and Clover limits the number of active
  // refresh tokens an app can have for each merchant (past it, prior tokens become invalid):
  // https://docs.clover.com/dev/docs/refresh-access-tokens
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/oauth/v2/authorize', tokenUrl: 'https://{apiHost}/oauth/v2/token',
    refreshUrl: 'https://{apiHost}/oauth/v2/refresh', json: true,
    help: 'For a Clover merchant in North America, Europe or Latin America: a merchant in Asia Pacific (Australia, Singapore) or Japan cannot connect, a Payments Plus merchant cannot reach items or orders, and a healthcare merchant in a category Clover restricts cannot install an app that reads customers or inventory. Clover approves the developer\'s account, then reviews an app before it is published in the Clover App Market. The grant holds every permission the app was given, which the merchant approved when installing it (Read or Write for each data category, such as customers, employees, inventory, merchant, orders and payments), not only the reads this connection makes. In North America, each business location is its own merchant and connects on its own.' }],
  scopes: { default: [] },
  // The redirect carries the merchant (`merchant_id`) beside the code; identify proves it on the base:
  // https://docs.clover.com/dev/docs/high-trust-app-auth-flow
  save: { merchant_id: 'callback.merchant_id' },
  // No revoke: its OAuth page documents none an app can call: https://docs.clover.com/dev/docs/high-trust-app-auth-flow
  // `User-Agent` is required on every call, to identify the application: the library sends its own; an app may send
  // its own on its calls.
  http: { baseUrl: 'https://{apiHost}/v3/merchants/{merchant_id}', host: ['api.clover.com', 'api.eu.clover.com', 'api.la.clover.com', 'www.clover.com', 'www.eu.clover.com', 'www.la.clover.com'],
    headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: {} },
  identify: { request: {}, id: 'id', name: 'name' },
  // The `X-Clover-Auth` header holds the app's Clover Auth Code key; a message names no delivery id. The first POST to
  // a callback URL verifies it: it carries a `verificationCode` and no `X-Clover-Auth`, since the key "displays in
  // every message header" only after that, so this check refuses it and the app reads the code itself:
  // https://docs.clover.com/dev/docs/webhooks
  webhook: { kind: 'token', header: 'x-clover-auth' },
  // `offset` is "the number of line items that are excluded from the search results"; a list is `elements`:
  // https://docs.clover.com/dev/docs/paginating-elements
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'elements' } },
  operations: {
    'items.list': { docs: `${ref}/inventorygetitems`, path: '/items', paging: 'offset', records: 'elements', params: { limit },
      result: { elements: [item] } },
    'items.get': { docs: `${ref}/inventorygetitem`, path: '/items/{itemId}', notFound: 'null',
      params: { itemId: { in: 'path', type: 'string', required: true } }, result: item },
    'orders.list': { docs: `${ref}/ordergetorders`, path: '/orders', paging: 'offset', records: 'elements', params: { limit },
      result: { elements: [order] } },
    'orders.get': { docs: `${ref}/ordergetorder`, path: '/orders/{orderId}', notFound: 'null',
      params: { orderId: { in: 'path', type: 'string', required: true } }, result: order },
    // It returns personal data: each customer's first and last name, read with the app's Read customers permission
    // (Clover's gate; in Europe each other field needs its own permission). Emails, phones, addresses and cards come
    // only with `expand`, which the entry does not send.
    'customers.list': { docs: `${ref}/customersgetcustomers`, path: '/customers', paging: 'offset', records: 'elements',
      params: { limit }, result: { elements: [customer] } },
    // It returns personal data: the customer's first and last name, read with the app's Read customers permission
    // (Clover's gate; in Europe each other field needs its own permission).
    'customers.get': { docs: `${ref}/customersgetcustomer`, path: '/customers/{customerId}', notFound: 'null',
      params: { customerId: { in: 'path', type: 'string', required: true } }, result: customer },
  },
});
