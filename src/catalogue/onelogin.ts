import { defineProvider } from '../catalogue.js';

/** OneLogin (API v2): an API credential pair exchanged for a 10-hour bearer token on the account's own subdomain, whose
 * answer names the account. The pair can also read custom attributes, which may hold any data the account keeps, and a
 * Manage scope sets passwords and roles; the entry declares only reads. No page states a v2 rate limit or webhooks:
 * https://developers.onelogin.com/api-docs/2/oauth20-tokens/get-rate-limit */
const ref = 'https://developers.onelogin.com/api-docs/2';
const user = { id: 'integer', 'email?': 'string', 'username?': 'string', 'firstname?': 'string', 'lastname?': 'string',
  'status?': 'integer', 'group_id?': 'integer', 'updated_at?': 'string' } as const;

export const onelogin = defineProvider({
  id: 'onelogin', name: 'OneLogin', docs: `${ref}/oauth20-tokens/generate-tokens-2`,
  categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'OneLogin subdomain', help: 'The first part of your OneLogin address, before .onelogin.com.' },
  { name: 'clientId', title: 'Client ID',
    help: 'An API credential pair\'s client ID, made by an account owner or administrator under Developers > API Credentials.' },
  { name: 'clientSecret', title: 'Client secret', secret: true,
    help: 'The pair\'s client secret. Give the pair the Read All scope: the groups list asks for it (Read Users reads users only).' }],
  auth: [{ kind: 'token', request: { url: 'https://{subdomain}.onelogin.com/auth/oauth2/v2/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://{subdomain}.onelogin.com/api/2', host: '*.onelogin.com' },
  errors: { detail: 'name' },
  identify: { id: 'tokenAnswer.account_id' },
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'users.list': { docs: `${ref}/users/list-users`, path: '/users', paging: 'link', result: [user] },
    'users.get': { docs: `${ref}/users/get-user`, path: '/users/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: user },
    'groups.list': { docs: `${ref}/groups/list-groups`, path: '/groups', paging: 'link',
      result: [{ id: 'integer', 'name?': 'string', 'policy_id?': 'integer', 'total_users?': 'integer' }] },
  },
});
