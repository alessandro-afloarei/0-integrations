import { defineProvider } from '../catalogue.js';

/** Checkr on OAuth 2, its Partner Program ("Your customers run checks through your platform"): the partner
 * application's client id names its authorize URL, and "Live/production activity requires approval" after Checkr's
 * integration review (https://docs.checkr.com/partners/production-approval). An access token is one of the
 * "long-lived, account-level API keys", valid until revoked: there is no refresh, and the API key reaches the same
 * account. The API without the Partner Program runs no checks for an app's customers, so the key is for your own
 * account. Both read background-check results and candidates' social security numbers and dates of birth at Checkr,
 * and a partner token's answered scope (`read_write`) can also order checks; the entry declares candidates'
 * identifiers alone, and orders none. */
export const checkr = defineProvider({
  id: 'checkr', name: 'Checkr', docs: 'https://docs.checkr.com/partners/getting-started',
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://partners.checkr.com/authorize/{clientId}', tokenUrl: 'https://api.checkr.com/oauth/tokens',
    authorizeParams: { response_type: 'code' }, send: { basic: ['{token}', ''] } },
    { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Checkr account.' }], send: { basic: ['{apiKey}', ''] } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.checkr.com/v1' },
  // The account the token reaches: a partner token's is the connected customer's.
  identify: { request: { path: '/account' }, id: 'id' },
  operations: {
    'candidates.list': { docs: 'https://docs.checkr.com/apis/openapi/candidates/listofcandidates', path: '/candidates',
      params: { page: { in: 'query', type: 'integer' }, per_page: { in: 'query', type: 'integer', description: '25 by default.' } },
      result: { data: [{ id: 'string', 'custom_id?': 'string', 'created_at?': 'string' }] } },
  },
});
