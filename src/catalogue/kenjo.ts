import { defineProvider } from '../catalogue.js';

/** Kenjo, API v1: the API key logs in at /auth/login for a token, already "Bearer …", on the production or the sandbox
 * host; the login is the credential check. A key always reaches employees, whose financial, home and confidential
 * sections hold bank details, tax ids, birthdates and home addresses; compensation holds salaries. The entry declares
 * none. No rate limit is stated for reads. */
const hosts = ['api.kenjo.io', 'sandbox-api.kenjo.io'] as const;
const account = { _id: 'string', 'email?': 'string', 'externalId?': 'string', 'language?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '25, 50 or 100; 50 by default.' } } as const;
const ref = 'https://kenjo.readme.io/reference';

export const kenjo = defineProvider({
  id: 'kenjo', name: 'Kenjo', docs: `${ref}/post_auth-login`,
  categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.kenjo.io',
    help: 'Production, or the sandbox; Kenjo\'s Customer Success activates the API for each.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'Kenjo\'s Customer Success team activates the API first; then an admin generates a key under Settings, Integrations, API. It always reaches employees; enable the other collections you call, and leave the Confidential permission off.' }],
  auth: [{ kind: 'token', send: { header: 'authorization' },
    request: { url: 'https://{apiHost}/api/v1/auth/login', json: true, body: { apiKey: '{apiKey}' }, token: 'token' } }],
  http: { baseUrl: 'https://{apiHost}/api/v1', host: hosts },
  // `offset` is the page number, 1 by default; `metadata.total` counts every row for the filters.
  paging: { pages: { kind: 'page', send: { query: 'offset' }, list: 'data', total: { entries: 'metadata.total' } } },
  operations: {
    'employees.list': { docs: `${ref}/get_employees`, path: '/employees', result: { data: [account] } },
    'employees.get': { docs: `${ref}/get_employees-employeeid`, path: '/employees/{employeeId}',
      params: { employeeId: { in: 'path', type: 'string', required: true } },
      result: { account: { _id: 'string', 'email?': 'string', 'isActive?': 'boolean' },
        'personal?': { 'firstName?': 'string', 'lastName?': 'string' },
        'work?': { 'departmentId?': 'string', 'officeId?': 'string', 'jobTitle?': 'string' } } },
    'departments.list': { docs: `${ref}/get_departments`, path: '/departments',
      params: { name: { in: 'query', type: 'string' } }, result: [{ _id: 'string', 'name?': 'string' }] },
    'offices.list': { docs: `${ref}/get_offices`, path: '/offices', params: { name: { in: 'query', type: 'string' } },
      result: [{ _id: 'string', 'name?': 'string', 'companyId?': 'string', 'city?': 'string', 'country?': 'string',
        'activeForShiftplan?': 'boolean' }] },
    'timeOffRequests.list': { docs: `${ref}/get_time-off-requests`, path: '/time-off/requests', paging: 'pages', records: 'data',
      params: { from: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD, at most 92 days before `to`.' },
        to: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        _userId: { in: 'query', type: 'string', description: 'One employee\'s `_id`.' },
        _timeOffTypeId: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['Approved', 'Declined', 'Cancelled', 'Pending', 'Submitted', 'Processed',
          'CancelledAfterProcessed', 'InApproval'] }, ...limit },
      result: { data: [{ _id: 'string', '_userId?': 'string', '_timeOffTypeId?': 'string', 'status?': 'string', 'from?': 'string',
        'to?': 'string', '_createdAt?': 'string' }] } },
    'timeOffTypes.list': { docs: `${ref}/get_time-off-types`, path: '/time-off/types', paging: 'pages', records: 'data', params: limit,
      result: { data: [{ _id: 'string', 'name?': 'string' }] } },
  },
});
