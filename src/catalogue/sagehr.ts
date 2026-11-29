import { defineProvider } from '../catalogue.js';

/** Sage HR (formerly CakeHR): the API key in `X-Auth-Token`, on the company's own subdomain. Every value is read from its
 * API description: https://sagehr.docs.apiary.io/api-description-document. The key can also read dates of birth, tax
 * and personal identification numbers, home addresses and compensations at Sage HR; the entry declares none. No page
 * states a rate limit or webhooks; lists page by `page` up to `meta.total_pages`. */
const ref = 'https://sagehr.docs.apiary.io/api-description-document';
const employee = { id: 'integer', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'team_id?': 'integer',
  'position?': 'string', 'reports_to_employee_id?': 'integer', 'employment_status?': 'string' } as const;
const position = { id: 'integer', 'title?': 'string', 'status?': 'string', 'created_at?': 'string', 'completed_at?': 'string',
  'link?': 'string', 'location_id?': 'integer', 'group_id?': 'integer' } as const;
const applicant = { id: 'integer', 'full_name?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
  'source?': 'string', 'created_at?': 'string', 'stage?': { id: 'integer', 'title?': 'string' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '30 by default, at most 100.' } } as const;

export const sagehr = defineProvider({
  id: 'sagehr', name: 'Sage HR', docs: ref,
  categories: ['hr'],
  fields: [{ name: 'subdomain', title: 'Sage HR subdomain', help: 'The first part of your Sage HR address, before .sage.hr.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'Your Sage HR API key. Sage HR\'s support article on its API says how to enable the API in your account.' }],
  auth: [{ kind: 'key', send: { header: 'x-auth-token' } }],
  http: { baseUrl: 'https://{subdomain}.sage.hr/api', host: '*.sage.hr' },
  errors: { detail: 'error_code' },
  // No endpoint names the company or the key's user: the teams list checks the key.
  identify: { request: { path: '/teams' } },
  paging: { pages: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.total_pages' } } },
  operations: {
    'employees.list': { docs: ref, path: '/employees', paging: 'pages', records: 'data', result: { data: [employee] } },
    'employees.get': { docs: ref, path: '/employees/{id}', params: id, result: { data: employee } },
    'teams.list': { docs: ref, path: '/teams', paging: 'pages', records: 'data',
      result: { data: [{ id: 'integer', 'name?': 'string', 'manager_ids?': ['integer'], 'employee_ids?': ['integer'] }] } },
    'timeOffRequests.list': { docs: ref, path: '/leave-management/requests', paging: 'pages', records: 'data',
      params: { from: { in: 'query', type: 'string', description: 'YYYY-MM-DD; the start of the current month by default.' },
        to: { in: 'query', type: 'string',
          description: 'YYYY-MM-DD; the end of the current month by default. From and to must be less than 65 days apart.' } },
      result: { data: [{ id: 'integer', 'status?': 'string', 'status_code?': 'string', 'policy_id?': 'integer',
        'employee_id?': 'integer', 'start_date?': 'string', 'end_date?': 'string', 'request_date?': 'string' }] } },
    'timeOffPolicies.list': { docs: ref, path: '/leave-management/policies',
      result: { data: [{ id: 'integer', 'name?': 'string', 'unit?': 'string', 'accrue_type?': 'string' }] } },
    'positions.list': { docs: ref, path: '/recruitment/positions', paging: 'pages', records: 'data', params: perPage,
      result: { data: [position] } },
    'positions.get': { docs: ref, path: '/recruitment/positions/{id}', params: id, result: { data: position } },
    'applicants.list': { docs: ref, path: '/recruitment/positions/{positionId}/applicants', paging: 'pages', records: 'data',
      params: { positionId: { in: 'path', type: 'integer', required: true }, ...perPage }, result: { data: [applicant] } },
    'applicants.get': { docs: ref, path: '/recruitment/applicants/{id}', params: id, result: { data: applicant } },
  },
});
