import { defineProvider } from '../catalogue.js';

/** BambooHR: OAuth 2 on the company's own domain, its app made in the developer portal and reviewed by BambooHR before
 * production access, or a user's API key for your own company. The key reads and edits what its user can, SSNs, birth
 * dates, addresses, pay and demographics included, each under an OAuth 2 scope not asked (`employee`: all non-sensitive
 * employee information). None is declared. Terms: https://www.bamboohr.com/legal/developer-terms-of-service */
const ref = 'https://documentation.bamboohr.com/reference';
const domain = { name: 'companyDomain', title: 'Company domain',
  help: 'The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com.' } as const;
const request = { id: 'integer', 'employeeId?': 'integer', 'categoryId?': 'integer', 'startDate?': 'string',
  'endDate?': 'string', 'unit?': 'string', 'status?': 'string', 'requestedAt?': 'string' } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer' } } as const;

export const bamboohr = defineProvider({
  id: 'bamboohr', name: 'BambooHR', docs: 'https://documentation.bamboohr.com/docs/getting-started.md',
  categories: ['hr'],
  fields: [domain],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{companyDomain}.bamboohr.com/authorize.php',
    tokenUrl: 'https://{companyDomain}.bamboohr.com/token.php?request=token',
    authorizeParams: { request: 'authorize', response_type: 'code' } },
  { kind: 'key', send: { basic: ['{apiKey}', 'x'] }, fields: [domain,
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'For your own company: BambooHR\'s developer terms allow API keys only for a customer\'s own internal systems, and an app for other companies signs in with OAuth. Find it under API Keys in the menu under your name; it reads what your BambooHR user can.' }] }],
  // `employee`: the narrower scopes the list also takes, employee:name ("Includes Any Employee Name Details") and
  // employee:job ("Employee Job Information"), name no work email, and no page maps a field to a scope.
  scopes: { default: ['company:info', 'employee', 'time_off', 'time_off:requests', 'time_off:requests.write', 'offline_access'] },
  // No revoke: its OAuth page documents none an app can call: https://documentation.bamboohr.com/docs/getting-started.md
  // A 429 carries `Retry-After`: https://documentation.bamboohr.com/docs/api-details.md
  http: { baseUrl: 'https://{companyDomain}.bamboohr.com/api/v1', host: '*.bamboohr.com', retry: {} },
  errors: { detail: ['error.code', 'type'] },
  // Both sign-ins name the company: https://documentation.bamboohr.com/reference/get-company-information.md
  identify: { request: { path: '/company_information' }, id: 'domain', name: 'displayName' },
  paging: { cursor: { kind: 'cursor', next: 'meta.page.nextCursor', send: { query: 'page[after]' } },
    pages: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.totalPages' } } },
  operations: {
    'employees.list': { docs: `${ref}/list-employees.md`, path: '/employees', paging: 'cursor', records: 'data',
      params: { 'page[limit]': { in: 'query', type: 'integer', description: '250 by default, at most 2500.' } },
      result: { data: [{ employeeId: 'string', 'firstName?': 'string', 'lastName?': 'string', 'preferredName?': 'string',
        'jobTitleName?': 'string', 'status?': 'string' }] } },
    'employees.get': { docs: `${ref}/get-employee.md`, path: '/employees/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true },
        fields: { in: 'query', type: 'firstName,lastName,workEmail', required: true,
          description: 'The fields the entry reads: without fields the answer holds only the id.' } },
      result: { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'workEmail?': 'string' } },
    'timeOffRequests.list': { docs: `${ref}/list-time-off-requests-v1.md`, path: '/time-off/requests', paging: 'pages',
      records: 'data', params: pageSize, result: { data: [request] } },
    'timeOffRequests.get': { docs: `${ref}/get-time-off-request.md`, path: '/time-off/requests/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: request },
    // Creates a time-off request for the employee named, in the approval workflow its approvers see: BambooHR
    // records it as REQUESTED. Its scope, time_off:requests.write, also lets a token approve and deny requests: the
    // entry declares neither.
    'timeOffRequests.create': { docs: `${ref}/create-time-off-request-v1.md`, method: 'POST', path: '/time-off/requests',
      kind: 'write',
      params: { employeeId: { in: 'body', type: 'integer', required: true },
        categoryId: { in: 'body', type: 'integer', required: true, description: 'A time off type\'s id.' },
        startDate: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        endDate: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD, inclusive.' },
        amount: { in: 'body', type: 'number', required: true,
          description: 'The whole range\'s amount in the type\'s unit, split evenly across its days with default hours.' },
        employeeNote: { in: 'body', type: 'string', description: 'At most 1024 characters.' } },
      result: request },
    'timeOffTypes.list': { docs: `${ref}/list-time-off-types.md`, path: '/meta/time_off/types',
      result: { timeOffTypes: [{ id: 'string', 'name?': 'string', 'units?': 'string' }] } },
  },
});
