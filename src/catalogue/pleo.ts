import { defineProvider } from '../catalogue.js';

/** Pleo External API, production: OAuth 2 alone, for a partner's integration (the provider issues the client after its
 * partner review: the Early Access Programme); standalone API keys are not self-service. Reads only; a 429 waits
 * `Retry-After`: https://developers.pleo.io/docs/current/authentication/api-base-urls
 * https://developers.pleo.io/docs/current/getting-started/developer-partnership-programme */
const employee = { id: 'string', companyId: 'string', email: 'string', firstName: 'string', lastName: 'string',
  isDeleted: 'boolean', 'jobTitle?': 'string', 'role?': 'string' } as const;
const vendor = { id: 'string', companyId: 'string', name: 'string', state: 'string', defaultCurrency: 'string',
  'country?': 'string', 'taxRegistrationNumber?': 'string', 'createdAt?': 'string' } as const;
const entry = { id: 'string', companyId: 'string', status: 'string', family: 'string', performedAt: 'string',
  transactionValue: 'unknown', 'employeeId?': 'string', 'merchant?': 'unknown' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'The most records a page returns.' } } as const;
const companyId = { in: 'query', type: 'string', required: true, description: 'The company the records belong to.' } as const;
const ref = 'https://developers.pleo.io/reference';

export const pleo = defineProvider({
  id: 'pleo', name: 'Pleo', docs: 'https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration',
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.pleo.io/oauth/authorize', tokenUrl: 'https://auth.pleo.io/oauth/token',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' } }],
  // Each refresh returns a new pair; the old one is discarded.
  scopes: { default: ['users:read', 'vendors:read', 'accounting-entries:read', 'company-balance:read'] },
  // No revoke: its OAuth page documents none an app can call (only how to handle a revoked token): https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration
  http: { baseUrl: 'https://external.pleo.io', retry: {} },
  // A credential check: introspect names the client and its scope, and no page says what its subject is.
  identify: { request: { path: '/v1/introspect' } },
  // https://developers.pleo.io/reference/pagination
  paging: { cursor: { kind: 'cursor', next: 'pagination.endCursor', more: 'pagination.hasNextPage', send: { query: 'after' } } },
  operations: {
    'accounts.list': { docs: `${ref}/company-balance/get-the-balance-for-a-company`, path: '/v1/companies/{companyId}/balance',
      params: { companyId: { in: 'path', type: 'string', required: true } },
      result: { data: { companyId: 'string', accounts: [{ id: 'string', isPrimary: 'boolean', balance: 'unknown' }] } } },
    'transactions.list': { docs: `${ref}/accounting-entries/v1/search-accounting-entries`, method: 'POST',
      path: '/v1/accounting-entries:search', kind: 'read', paging: 'cursor', records: 'data',
      params: { company_id: companyId, ...limit, includeDeleted: { in: 'body', type: 'boolean', required: true } },
      result: { data: [entry] } },
    'transactions.get': { docs: `${ref}/accounting-entries/v1/get-accounting-entry-by-id`,
      path: '/v1/accounting-entries/{accountingEntryId}', notFound: 'null',
      params: { accountingEntryId: { in: 'path', type: 'string', required: true } }, result: { data: entry } },
    'users.list': { docs: `${ref}/employees/search-for-employees`, path: '/v2/employees', paging: 'cursor', records: 'data',
      params: { ...limit, companyId: { in: 'query', type: 'string' }, email: { in: 'query', type: 'string' } },
      result: { data: [employee] } },
    'vendors.list': { docs: `${ref}/external-vendors/fetches-vendors-by-search-criteria`, method: 'POST', path: '/v1/vendors:search',
      kind: 'read', paging: 'cursor', records: 'data', params: { company_id: companyId, ...limit, name: { in: 'body', type: 'string' } },
      result: { data: [vendor] } },
    'vendors.get': { docs: `${ref}/external-vendors/retrieves-a-vendor-in-pleo-by-its-id`, path: '/v1/vendors/{id}',
      notFound: 'null', params: { id: { in: 'path', type: 'string', required: true } }, result: { data: vendor } },
  },
});
