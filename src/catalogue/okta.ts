import { defineProvider } from '../catalogue.js';

/** Okta (Management API v1): OAuth 2 on the org's own Okta domain, its app made inside each org and its Okta API scopes
 * granted there by a Super Admin, or an admin's SSWS token, which also reaches what the OAuth 2 help names (none
 * declared). A 429 waits for `X-Rate-Limit-Reset`: https://developer.okta.com/docs/reference/rl2-monitor/
 * Event hooks: https://developer.okta.com/docs/concepts/event-hooks/ (the app answers the one-off verification GET). */
const ref = 'https://developer.okta.com/docs/api/openapi/okta-management/management/tags';
const hosts = ['*.okta.com', '*.oktapreview.com', '*.okta-emea.com'] as const;
const domain = { name: 'domain', title: 'Okta domain',
  help: 'Your org\'s Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com.' } as const;
const user = { id: 'string', 'status?': 'string', 'created?': 'string', 'lastUpdated?': 'string',
  'profile?': { 'login?': 'string', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string' } } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'The number of results in a page.' } } as const;

export const okta = defineProvider({
  id: 'okta', name: 'Okta', docs: 'https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/',
  categories: ['hr'],
  fields: [domain],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{domain}/oauth2/v1/authorize', tokenUrl: 'https://{domain}/oauth2/v1/token',
    authorizeParams: { response_type: 'code' },
    help: 'It needs an Okta admin role: it reads the users your role lets you see, their profiles (addresses and phone numbers included) and credentials, and the groups with their members.' },
  { kind: 'key', send: { header: 'authorization', value: 'SSWS {token}' }, fields: [domain,
    { name: 'apiToken', title: 'API token', secret: true,
      help: 'An Okta API token. It acts with the privileges of the admin who created it, and expires after 30 days unused. Okta recommends OAuth 2.0 instead.' }] }],
  scopes: { default: ['okta.users.read', 'okta.groups.read', 'offline_access'] },
  revoke: { url: 'https://{domain}/oauth2/v1/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://{domain}/api/v1', host: hosts, headers: { accept: 'application/json', 'content-type': 'application/json' },
    retry: { onlyStated: true, wait: { header: 'x-rate-limit-reset', unit: 'epochSeconds' } } },
  errors: { detail: 'errorCode' },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['profile.email', 'profile.login'] },
  // A delivery holds its events whole: the page's sample event carries the client's `ipAddress` and its `ipChain`
  // (each IP with its city and geolocation).
  webhook: { kind: 'token', header: 'authorization', deliveryId: { body: ['eventId'] } },
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'users.list': { docs: `${ref}/user/other/listusers`, path: '/users', paging: 'link', params: limit, result: [user] },
    'users.get': { docs: `${ref}/user/other/getuser`, path: '/users/{id}',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The user\'s id, login or login shortname.' } },
      result: user },
    'groups.list': { docs: `${ref}/group/other/listgroups`, path: '/groups', paging: 'link', params: limit,
      result: [{ id: 'string', 'type?': 'string', 'created?': 'string', 'lastUpdated?': 'string',
        'profile?': { 'name?': 'string', 'description?': 'string' } }] },
  },
});
