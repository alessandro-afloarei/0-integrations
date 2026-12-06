import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const employee = { uuid: 'string', first_name: 'string', last_name: 'string', 'work_email?': 'string', 'title?': 'string', 'department_uuid?': 'string', 'manager_uuid?': 'string', 'terminated?': 'boolean' } as const;
const per = { per: { in: 'query', type: 'integer', description: '25 by default.' } } as const;
const company = { company_id: { in: 'path', type: 'string', required: true, description: 'The company\'s UUID.' } } as const;
const companyUuid = { company_uuid: { in: 'path', type: 'string', required: true, description: 'The company\'s UUID.' } } as const;
const ref = 'https://docs.gusto.com/app-integrations/reference';
export const gusto = defineProvider({
  id: 'gusto', name: 'Gusto', docs: 'https://docs.gusto.com/app-integrations/docs/oauth2', categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.gusto.com/oauth/authorize', tokenUrl: 'https://api.gusto.com/oauth/token', json: true, authorizeParams: { response_type: 'code' }, help: "It can read employees' dates of birth and home addresses, and their wage garnishments, such as court-ordered payments for child support or back taxes." }],
  scopes: { default: [] },
  revoke: { client: { url: 'https://api.gusto.com/oauth/revoke', token: 'access', json: true, body: { client_id: '{clientId}', client_secret: '{clientSecret}', token: '{token}' } } },
  http: { baseUrl: 'https://api.gusto.com', headers: { 'x-gusto-api-version': '2026-06-15' }, minIntervalMs: 300, retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/v1/token_info' }, id: 'resource.uuid' },
  errors: { detail: 'errors.0.category' },
  paging: { pages: { kind: 'page', send: { query: 'page' }, first: 1 } },
  operations: {
    'employees.list': { docs: `${ref}/get-v1-companies-company_id-employees`, path: '/v1/companies/{company_id}/employees', paging: 'pages', params: { ...company, terminated: { in: 'query', type: 'boolean', description: 'Those terminated, or scheduled to be.' }, onboarded: { in: 'query', type: 'boolean', description: 'Those who completed onboarding.' }, search_term: { in: 'query', type: 'string', description: 'A string to search for in the names.' }, location_uuid: { in: 'query', type: 'string', description: 'A primary work location\'s UUID.' }, ...per }, result: [employee] },
    'employees.get': { docs: `${ref}/get-v1-employees`, path: '/v1/employees/{employee_id}', notFound: 'null', params: { employee_id: pathStr }, result: employee },
    'departments.list': { docs: `${ref}/get-companies-departments`, path: '/v1/companies/{company_uuid}/departments', params: companyUuid, result: [{ uuid: 'string', 'title?': 'string', 'company_uuid?': 'string' }] },
    'locations.list': { docs: `${ref}/get-v1-companies-company_id-locations`, path: '/v1/companies/{company_id}/locations', paging: 'pages', params: { ...company, ...per }, result: [{ uuid: 'string', 'city?': 'string', 'state?': 'string', 'country?': 'string', 'active?': 'boolean' }] },
    'timeOffRequests.list': { docs: `${ref}/get-v1-companies-company_id-time_off_requests`, path: '/v1/companies/{company_id}/time_off_requests', params: { ...company, start_date: { in: 'query', type: 'string', description: 'Requests starting on or after this date (YYYY-MM-DD).' }, end_date: { in: 'query', type: 'string', description: 'Requests ending on or before this date (YYYY-MM-DD).' } }, result: [{ uuid: 'string', 'status?': 'string', 'policy_uuid?': 'string', 'employee?': { 'uuid?': 'string' }, 'days?': 'unknown' }] },
    'timeOffPolicies.list': { docs: `${ref}/get-v1-companies-company_uuid-time_off_policies`, path: '/v1/companies/{company_uuid}/time_off_policies', params: companyUuid, result: [{ uuid: 'string', company_uuid: 'string', name: 'string', policy_type: 'string', is_active: 'boolean' }] },
  },
});
