import { defineProvider } from '../catalogue.js';

/** Zettle by PayPal: OAuth 2 for a partner-hosted app any developer registers in the Zettle Developer Portal, or the
 * merchant's own API key and client ID through the assertion grant; one host per API. A purchase also carries
 * `userDisplayName`, `gpsCoordinates` and its `payments` (a `maskedPan`); the entry declares none of them. A 429 says
 * "Retry request later": https://developer.zettle.com/docs/api/purchase/api-reference-md */
const docs = 'https://developer.zettle.com/docs/api/purchase/api-reference-md';
const purchase = { purchaseUUID1: 'string', 'purchaseNumber?': 'integer', 'amount?': 'integer', 'currency?': 'string',
  'created?': 'string', 'refund?': 'boolean',
  'products?': [{ 'productUuid?': 'string', 'name?': 'string', 'quantity?': 'string', 'unitPrice?': 'number' }] } as const;
const markets = 'Only a merchant in a market Zettle\'s APIs support can connect: the United States, the United Kingdom, Sweden, Norway, Denmark, Finland, Germany, Mexico, the Netherlands, France, Spain and Italy.';

export const zettle = defineProvider({
  id: 'zettle', name: 'Zettle', docs: 'https://developer.zettle.com/docs/api/oauth/api-reference',
  categories: ['ecommerce'],
  // A refresh answers a new refresh token, which lasts 180 days.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.zettle.com/authorize', tokenUrl: 'https://oauth.zettle.com/token',
    authorizeParams: { response_type: 'code' },
    help: `The grant only reads the merchant's purchases (READ:PURCHASE): their amounts, products and payments (a masked card number), the staff member who took each and where it was made. A connection unused for 180 days ends. ${markets}` },
  // The merchant makes the key at my.zettle.com and shares it with its client ID; a token lasts 7200 seconds and the
  // same key asks the next one:
  // https://developer.zettle.com/docs/api/oauth/user-guides/set-up-app-authorisation/set-up-authorisation-assertion-grant
  { kind: 'token', request: { url: 'https://oauth.zettle.com/token',
    body: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', client_id: '{clientId}', assertion: '{apiKey}' } },
  fields: [{ name: 'clientId', title: 'Client ID', help: 'The client ID Zettle created together with the API key.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: `For your own Zettle account (Zettle's self-hosted app: one you run, or a developer you hire runs for you): an API key the Zettle merchant account owner creates at my.zettle.com (Integrations, then API Keys under Integration tools) with the READ:PURCHASE scope alone, which reads purchases with their payments (a masked card number), the staff member who took each and where it was made: a key reaches all the scopes chosen when it was made. It stays valid until the merchant revokes it there. ${markets}` }] }],
  scopes: { default: ['READ:PURCHASE'] },
  // "Remove a Zettle merchant from your app by disconnecting them from the app. This can be useful to clean up
  // registered webhooks and remove access.": https://developer.zettle.com/docs/api/oauth/api-reference
  revoke: { request: { base: 'oauth', method: 'DELETE', path: '/application-connections/self' } },
  http: { baseUrl: 'https://purchase.izettle.com', bases: { oauth: 'https://oauth.zettle.com' }, retry: {} },
  identify: { request: { path: '/users/self', base: 'oauth' }, id: 'organizationUuid' },
  operations: {
    // One page: no page states how the walk by `lastPurchaseHash` ends.
    'purchases.list': { docs, path: '/purchases/v2',
      params: { startDate: { in: 'query', type: 'string', description: 'UTC, inclusive (2020-01-01 or 2020-01-01T17:00); three years back by default.' },
        endDate: { in: 'query', type: 'string', description: 'UTC, exclusive.' },
        limit: { in: 'query', type: 'integer', description: '1 to 1000.' },
        descending: { in: 'query', type: 'boolean', description: 'The most recent purchases first; false by default.' },
        lastPurchaseHash: { in: 'query', type: 'string', description: 'The lastPurchaseHash of a previous answer, for the next page.' } },
      result: { purchases: [purchase], 'lastPurchaseHash?': 'string' } },
    'purchases.get': { docs, path: '/purchases/v2/{purchaseUuid}', notFound: 'null',
      params: { purchaseUuid: { in: 'path', type: 'string', required: true } }, result: purchase },
  },
});
