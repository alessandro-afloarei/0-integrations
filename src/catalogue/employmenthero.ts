import { defineProvider } from '../catalogue.js';

/** Employment Hero (API v1, a Platinum plan or above): OAuth 2 alone, the app registered in the Developer Portal with
 * its scopes chosen once; a token lasts 15 minutes. The entry declares none of the data the help names. Requests and
 * limits: https://developer.employmenthero.com/postman-collection.json
 * https://developer.employmenthero.com/api-references */
const ref = 'https://developer.employmenthero.com/api-references';
const org = { organisation_id: { in: 'path', type: 'string', required: true,
  description: 'An organisation\'s id, from organisations.list.' } } as const;
const perPage = { item_per_page: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const employee = { id: 'string', 'account_email?': 'string', 'first_name?': 'string', 'last_name?': 'string',
  'job_title?': 'string', 'status?': 'string', 'start_date?': 'string', 'termination_date?': 'string' } as const;
const leave = { id: 'string', 'start_date?': 'string', 'end_date?': 'string', 'status?': 'string', 'employee_id?': 'string',
  'leave_category_id?': 'string', 'unit_type?': 'string', 'updated_at?': 'string' } as const;
const named = { id: 'string', 'name?': 'string' } as const;

export const employmenthero = defineProvider({
  id: 'employmenthero', name: 'Employment Hero', docs: `${ref}/authentication/obtain-access-token.md`,
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.employmenthero.com/oauth2/authorize',
    tokenUrl: 'https://oauth.employmenthero.com/oauth2/token', authorizeParams: { response_type: 'code' },
    help: "It reaches what your Employment Hero roles allow, within the permissions the app was registered with, which can include employees' dates of birth, addresses, bank accounts, pay and payslips, and UK national insurance numbers and taxpayer references." }],
  // No scope is sent: the app's scopes are picked once, when it is made in the Developer Portal.
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call: https://developer.employmenthero.com/api-references/authentication/obtain-access-token.md
  http: { baseUrl: 'https://api.employmenthero.com/api', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/v1/user_info' }, id: 'data.id', name: ['data.memberships.0.name', 'data.memberships.0.email'] },
  paging: { pages: { kind: 'page', send: { query: 'page_index' }, list: 'data.items', total: { pages: 'data.total_pages' } } },
  operations: {
    'organisations.list': { docs: `${ref}/organisation/get-organisations/v1.md`, path: '/v1/organisations', paging: 'pages',
      records: 'data.items', params: perPage, result: { data: { items: [{ ...named, 'country?': 'string' }] } } },
    'employees.list': { docs: `${ref}/employee/get-employees/v1.md`, path: '/v1/organisations/{organisation_id}/employees',
      paging: 'pages', records: 'data.items', params: { ...org, ...perPage }, result: { data: { items: [employee] } } },
    'employees.get': { docs: `${ref}/employee/get-employee/v1.md`, path: '/v1/organisations/{organisation_id}/employees/{id}',
      params: { ...org, id: { in: 'path', type: 'string', required: true } }, result: { data: employee } },
    'teams.list': { docs: `${ref}/team/get-teams/v1.md`, path: '/v1/organisations/{organisation_id}/teams', paging: 'pages',
      records: 'data.items', params: { ...org, ...perPage }, result: { data: { items: [{ ...named, 'status?': 'string' }] } } },
    'workLocations.list': { docs: `${ref}/work-location/get-work-locations/v1.md`,
      path: '/v1/organisations/{organisation_id}/work_locations', paging: 'pages', records: 'data.items',
      params: { ...org, ...perPage }, result: { data: { items: [{ ...named, 'country?': 'string' }] } } },
    'leaveRequests.list': { docs: `${ref}/leave-request/get-leave-requests/v1.md`,
      path: '/v1/organisations/{organisation_id}/leave_requests', paging: 'pages', records: 'data.items',
      params: { ...org, ...perPage, start_date: { in: 'query', type: 'string', description: 'YYYY-MM-DD.' },
        end_date: { in: 'query', type: 'string', description: 'YYYY-MM-DD.' } },
      result: { data: { items: [leave] } } },
    'leaveRequests.get': { docs: `${ref}/leave-request/get-leave-request/v1.md`,
      path: '/v1/organisations/{organisation_id}/leave_requests/{id}',
      params: { ...org, id: { in: 'path', type: 'string', required: true } }, result: { data: leave } },
    'leaveCategories.list': { docs: `${ref}/leave-category/get-leave-categories/v1.md`,
      path: '/v1/organisations/{organisation_id}/leave_categories', paging: 'pages', records: 'data.items',
      params: { ...org, ...perPage }, result: { data: { items: [{ ...named, 'unit_type?': 'string' }] } } },
  },
});
