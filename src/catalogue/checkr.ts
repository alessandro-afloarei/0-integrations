import { defineProvider } from '../catalogue.js';

/** Checkr on OAuth 2, its Partner Program ("Your customers run checks through your platform"): "Live/production
 * activity requires approval" after Checkr's integration review. The key is for your own account and reaches what the
 * OAuth 2 help names; the entry reads ids: https://docs.checkr.com/partners/production-approval */
const ref = 'https://docs.checkr.com/apis/openapi/candidates';
// A background check's case: its candidate's ids and its reports' ids, never a name, a result or an adjudication.
const candidate = { id: 'string', 'custom_id?': 'string', 'report_ids?': ['string'], 'uri?': 'string' } as const;

export const checkr = defineProvider({
  id: 'checkr', name: 'Checkr', docs: 'https://docs.checkr.com/partners/getting-started',
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://partners.checkr.com/authorize/{clientId}', tokenUrl: 'https://api.checkr.com/oauth/tokens',
    authorizeParams: { response_type: 'code' }, send: { basic: ['{token}', ''] }, reusesGrant: true,
    help: "Only a Checkr user with the Admin role can connect an existing Checkr account. Its token is an account-level key for your whole Checkr account, valid until revoked: it can read candidates' birth dates, the last four digits of their SSNs, their driver licence numbers, postal addresses, mothers' maiden names and adjudications, read reports with their results, and order new background checks." },
    { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true,
      help: 'For your own Checkr account: its Customer Agreement bars sharing API keys with your service providers unless Checkr approves it in writing.' }],
    send: { basic: ['{apiKey}', ''] } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.checkr.com/v1', bases: { oauth: 'https://api.checkr.com/oauth' },
    // 1200 requests a minute; its reset header's unit is not stated; the first wait it advises is 2 seconds:
    // https://docs.checkr.com/apis/reference
    retry: { defaultWaitMs: 2_000 } },
  // The account the token reaches: a partner token's is the connected customer's.
  identify: { request: { path: '/account' }, id: 'id' },
  // The deauthorize, the token as the Basic user, "to deprecate a customer's access token": it disconnects the customer
  // account from the app, one connection per account (a failed identify keeps the grant):
  // https://docs.checkr.com/partners/getting-started
  revoke: { request: { base: 'oauth', method: 'POST', path: '/deauthorize' } },
  // Pages counted from 1; `count` is the total number of items.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { entries: 'count' } } },
  operations: {
    'candidates.list': { docs: `${ref}/listofcandidates`, path: '/candidates', paging: 'page', records: 'data',
      params: { per_page: { in: 'query', type: 'integer', description: '25 by default, at most 100.' },
        custom_id: { in: 'query', type: 'string' } },
      result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/getcandidate`, path: '/candidates/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: candidate },
  },
  // HMAC-SHA256 of the raw body, hex: keyed by the partner app's client secret for a partner token's objects, else by
  // the account's oldest secret API key. "When `include_object` is ON, the full related object is included in
  // `data.object`": a candidate's date of birth, the last four digits of its SSN, its driver licence numbers, postal
  // address, mother's maiden name and adjudication, or a report's result: https://docs.checkr.com/apis/webhooks
  webhook: { kind: 'hmac', header: 'x-checkr-signature', deliveryId: { body: ['id'] } },
});
