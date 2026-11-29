import { defineProvider } from '../catalogue.js';

/** Deel on OAuth 2, an app of the kind "Integration, acting as the organization": its tokens act for the whole
 * organization, as the organization token does, and every OAuth 2 call carries the app's client id in `x-client-id`.
 * Until Deel reviews the app it serves its own organization alone: "Once approved, your app is available to all Deel
 * customers" (https://developer.deel.com/api/stable/partners/publishing-to-app-store). Authorizing an OAuth app, or
 * creating a token, needs the organization's completed Customer Due Diligence check. Refresh tokens are single-use.
 * Both sign-ins can read birth dates, addresses, nationalities, national and tax ids and pay at Deel; the entry
 * declares none of them. */
export const deel = defineProvider({
  id: 'deel', name: 'Deel', docs: 'https://developer.deel.com/api/oauth',
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.deel.com/oauth2/authorize', tokenUrl: 'https://app.deel.com/oauth2/tokens', clientAuth: 'basic',
    authorizeParams: { response_type: 'code' }, repeat: ['redirect_uri'] },
    { kind: 'key', fields: [{ name: 'apiToken', title: 'Organization token', secret: true,
      help: 'An organization token, from Organization settings, Developer, Tokens: it acts for the whole organization.' }] }],
  // The organization, and the people list, which names both people:read and worker:read.
  scopes: { default: ['organizations:read', 'people:read', 'worker:read'] },
  http: { baseUrl: 'https://api.letsdeel.com/rest', headers: { 'x-client-id': '{clientId}' } },
  identify: { request: { path: '/organizations' }, id: 'data.0.id', name: 'data.0.name' },
  operations: {
    'people.list': { docs: 'https://developer.deel.com/api/hris-endpoints/people/get-people', path: '/people',
      params: { offset: { in: 'query', type: 'integer', description: '0 by default.' }, limit: { in: 'query', type: 'integer' },
        search: { in: 'query', type: 'string' } },
      result: { data: [{ id: 'string', 'full_name?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'job_title?': 'string',
        'hiring_status?': 'string', 'worker_id?': 'unknown', 'updated_at?': 'string' }] } },
  },
});
