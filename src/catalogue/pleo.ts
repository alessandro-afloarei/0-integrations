import { bodyStr, defineProvider, pathStr, queryStr } from '../catalogue-helpers.js';
const employee = { id: 'string', companyId: 'string', email: 'string', firstName: 'string', lastName: 'string', isDeleted: 'boolean', 'jobTitle?': 'string', 'role?': 'string' } as const;
const vendor = { id: 'string', companyId: 'string', name: 'string', state: 'string', defaultCurrency: 'string', 'country?': 'string', 'taxRegistrationNumber?': 'string', 'createdAt?': 'string' } as const;
const entry = { id: 'string', companyId: 'string', status: 'string', family: 'string', performedAt: 'string', transactionValue: 'unknown', 'employeeId?': 'string', 'merchant?': 'unknown' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'The most records a page returns.' } } as const;
const companyId = { in: 'query', type: 'string', required: true, description: 'The company the records belong to.' } as const;
const ref = 'https://developers.pleo.io/reference';
export const pleo = defineProvider({
  id: 'pleo', name: 'Pleo', docs: 'https://developers.pleo.io/docs/current/integration-design/auth/oauth/getting-set-up/oauth-client-configuration', categories: ['finance'],
  // The client's header, as https://developers.pleo.io/docs/current/how-tos/oauth/how-to-handle-redirects-and-exchange-authorisation-code.md gives it, read 2026-12-30:
  // `Basic` followed by the Base64-encoded `client_id:client_secret`
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.pleo.io/oauth/authorize', tokenUrl: 'https://auth.pleo.io/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['users:read', 'vendors:read', 'accounting-entries:read', 'company-balance:read'] },
  http: { baseUrl: 'https://external.pleo.io', retry: {} },
  identify: { request: { path: '/v1/introspect' } },
  paging: { cursor: { kind: 'cursor', next: 'pagination.endCursor', more: 'pagination.hasNextPage', send: { query: 'after' } } },
  operations: {
    'accounts.list': { docs: `${ref}/company-balance/get-the-balance-for-a-company`, path: '/v1/companies/{companyId}/balance', params: { companyId: pathStr }, result: { data: { companyId: 'string', accounts: [{ id: 'string', isPrimary: 'boolean', balance: 'unknown' }] } } },
    'transactions.list': { docs: `${ref}/accounting-entries/v1/search-accounting-entries`, method: 'POST', path: '/v1/accounting-entries:search', kind: 'read', paging: 'cursor', records: 'data', params: { company_id: companyId, ...limit, includeDeleted: { in: 'body', type: 'boolean', required: true } }, result: { data: [entry] } },
    'transactions.get': { docs: `${ref}/accounting-entries/v1/get-accounting-entry-by-id`, path: '/v1/accounting-entries/{accountingEntryId}', notFound: 'null', params: { accountingEntryId: pathStr }, result: { data: entry } },
    'users.list': { docs: `${ref}/employees/search-for-employees`, path: '/v2/employees', paging: 'cursor', records: 'data', params: { ...limit, companyId: queryStr, email: queryStr }, result: { data: [employee] } },
    'vendors.list': { docs: `${ref}/external-vendors/fetches-vendors-by-search-criteria`, method: 'POST', path: '/v1/vendors:search', kind: 'read', paging: 'cursor', records: 'data', params: { company_id: companyId, ...limit, name: bodyStr }, result: { data: [vendor] } },
    'vendors.get': { docs: `${ref}/external-vendors/retrieves-a-vendor-in-pleo-by-its-id`, path: '/v1/vendors/{id}', notFound: 'null', params: { id: pathStr }, result: { data: vendor } },
  },
});
