import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://docs.checkr.com/apis/openapi/candidates';
const candidate = { id: 'string', 'custom_id?': 'string', 'report_ids?': ['string'], 'uri?': 'string' } as const;
export const checkr = defineProvider({
  id: 'checkr', name: 'Checkr', docs: 'https://docs.checkr.com/partners/getting-started', categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://partners.checkr.com/authorize/{clientId}', tokenUrl: 'https://api.checkr.com/oauth/tokens', authorizeParams: { response_type: 'code' }, send: { basic: ['{token}', ''] }, reusesGrant: true, help: "Only a Checkr user with the Admin role can connect an existing Checkr account. Its token is an account-level key for your whole Checkr account, valid until revoked: it can read candidates' birth dates, the last four digits of their SSNs, their driver licence numbers, postal addresses, mothers' maiden names and adjudications, read reports with their results, and order new background checks." }, { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Checkr account: its Customer Agreement bars sharing API keys with your service providers unless Checkr approves it in writing.' }], send: { basic: ['{apiKey}', ''] } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.checkr.com/v1', bases: { oauth: 'https://api.checkr.com/oauth' }, retry: { defaultWaitMs: 2000 } },
  identify: { request: { path: '/account' }, id: 'id' },
  revoke: { request: { base: 'oauth', method: 'POST', path: '/deauthorize' } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { entries: 'count' } } },
  operations: {
    'candidates.list': { docs: `${ref}/listofcandidates`, path: '/candidates', paging: 'page', records: 'data', params: { per_page: { in: 'query', type: 'integer', description: '25 by default, at most 100.' }, custom_id: queryStr }, result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/getcandidate`, path: '/candidates/{id}', params: { id: pathStr }, result: candidate },
  },
  webhook: { kind: 'hmac', header: 'x-checkr-signature', deliveryId: { body: ['id'] } },
});
