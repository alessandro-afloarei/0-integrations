import { defineProvider } from '../catalogue.js';

/** Spendesk, live: OAuth 2 for a partner's integration (the provider issues the client after its partner review: the
 * Spendesk partnerships team sets it up), or a company API key's client id and secret for your own company; reads only,
 * one company per connection. Cards and transactions are experimental, on request: not declared. Limits and the 429:
 * https://developer.spendesk.com/reference/rate-limiting */
const user = { id: 'string', companyId: 'string', firstName: 'string', lastName: 'string', email: 'string', status: 'string' } as const;
const supplier = { id: 'string', name: 'string', 'legalName?': 'string', 'registrationNo?': 'string', 'vatNo?': 'string',
  isArchived: 'boolean', createdAt: 'string', updatedAt: 'string' } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer', description: 'Records per page: 30 by default, at most 30.' } } as const;
const ref = 'https://developer.spendesk.com/reference';

export const spendesk = defineProvider({
  id: 'spendesk', name: 'Spendesk', docs: `${ref}/how-to-authenticate`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://public-api.spendesk.com/v1/oauth2/authorize',
    tokenUrl: 'https://public-api.spendesk.com/v1/oauth2/token/create', authorizeParams: { response_type: 'code' } },
  { kind: 'token', request: { url: 'https://public-api.spendesk.com/v1/auth/token', body: { grant_type: 'client_credentials' },
    json: true, basic: ['{clientId}', '{clientSecret}'] },
  fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true,
    help: 'For your own company: an API key from Settings, Integrations, Manage API access (an Account Owner or Admin), with the wallet-summary:read, user:read and supplier:read scopes. An integration used by many Spendesk customers is an OAuth 2 app instead.' }] }],
  scopes: { default: ['wallet-summary:read', 'user:read', 'supplier:read'] },
  // No revoke: its OAuth page documents none an app can call: https://developer.spendesk.com/reference/how-to-authenticate
  // `retry-after` and `x-ratelimit-reset` give the seconds to wait; every request is refused until the reset.
  http: { baseUrl: 'https://public-api.spendesk.com', retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 's' } } },
  // The wallet is the company the connection reaches; an organisation-level connection, which names a company on each
  // call, is refused here (a 400 without `X-Company-Id`).
  identify: { request: { path: '/v1/wallet-summary' }, id: 'id', name: 'name' },
  errors: { detail: 'errors.0.code' },
  // Pages start at 1; a page past the last is a 404, so the walk stops at `meta.pagination.total`:
  // https://developer.spendesk.com/reference/pagination
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { entries: 'meta.pagination.total' } } },
  operations: {
    'users.list': { docs: `${ref}/v1-get-users`, path: '/v1/users', paging: 'page', records: 'data',
      params: { ...pageSize, status: { in: 'query', type: 'string', enum: ['active', 'archived', 'pending'] } },
      result: { data: [user] } },
    'suppliers.list': { docs: `${ref}/v1-get-suppliers`, path: '/v1/suppliers', paging: 'page', records: 'data',
      params: { ...pageSize, search: { in: 'query', type: 'string', description: 'Free-text supplier search, for example by name.' } },
      result: { data: [supplier] } },
    'suppliers.get': { docs: `${ref}/v1-get-supplier-by-id`, path: '/v1/suppliers/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: supplier },
  },
});
