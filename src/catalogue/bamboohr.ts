import { defineProvider } from '../catalogue.js';
import { pathInt, pathStr, queryInt } from '../catalogue-helpers.js';
const ref = 'https://documentation.bamboohr.com/reference';
const domain = { name: 'companyDomain', title: 'Company domain', help: 'The part of your BambooHR address before .bamboohr.com: mycompany for mycompany.bamboohr.com.' } as const;
const request = { id: 'integer', 'employeeId?': 'integer', 'categoryId?': 'integer', 'startDate?': 'string', 'endDate?': 'string', 'unit?': 'string', 'status?': 'string', 'requestedAt?': 'string' } as const;
const pageSize = { pageSize: queryInt } as const;
export const bamboohr = defineProvider({
  id: 'bamboohr', name: 'BambooHR', docs: 'https://documentation.bamboohr.com/docs/getting-started.md', categories: ['hr'],
  fields: [domain],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{companyDomain}.bamboohr.com/authorize.php', tokenUrl: 'https://{companyDomain}.bamboohr.com/token.php?request=token', authorizeParams: { request: 'authorize', response_type: 'code' } }, { kind: 'key', send: { basic: ['{apiKey}', 'x'] }, fields: [domain, { name: 'apiKey', title: 'API key', secret: true, help: 'For your own company: BambooHR\'s developer terms allow API keys only for a customer\'s own internal systems, and an app for other companies signs in with OAuth. Find it under API Keys in the menu under your name; it reads what your BambooHR user can.' }] }],
  scopes: { default: ['company:info', 'employee', 'time_off', 'time_off:requests', 'time_off:requests.write', 'offline_access'] },
  http: { baseUrl: 'https://{companyDomain}.bamboohr.com/api/v1', host: '*.bamboohr.com', retry: {} },
  errors: { detail: ['error.code', 'type'] },
  identify: { request: { path: '/company_information' }, id: 'domain', name: 'displayName' },
  paging: { cursor: { kind: 'cursor', next: 'meta.page.nextCursor', send: { query: 'page[after]' } }, pages: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.totalPages' } } },
  operations: {
    'employees.list': { docs: `${ref}/list-employees.md`, path: '/employees', paging: 'cursor', records: 'data', params: { 'page[limit]': { in: 'query', type: 'integer', description: '250 by default, at most 2500.' } }, result: { data: [{ employeeId: 'string', 'firstName?': 'string', 'lastName?': 'string', 'preferredName?': 'string', 'jobTitleName?': 'string', 'status?': 'string' }] } },
    'employees.get': { docs: `${ref}/get-employee.md`, path: '/employees/{id}', notFound: 'null', params: { id: pathStr, fields: { in: 'query', type: 'firstName,lastName,workEmail', required: true, description: 'The fields the entry reads: without fields the answer holds only the id.' } }, result: { id: 'string', 'firstName?': 'string', 'lastName?': 'string', 'workEmail?': 'string' } },
    'timeOffRequests.list': { docs: `${ref}/list-time-off-requests-v1.md`, path: '/time-off/requests', paging: 'pages', records: 'data', params: pageSize, result: { data: [request] } },
    'timeOffRequests.get': { docs: `${ref}/get-time-off-request.md`, path: '/time-off/requests/{id}', notFound: 'null', params: { id: pathInt }, result: request },
    'timeOffRequests.create': { docs: `${ref}/create-time-off-request-v1.md`, method: 'POST', path: '/time-off/requests', kind: 'write', params: { employeeId: { in: 'body', type: 'integer', required: true }, categoryId: { in: 'body', type: 'integer', required: true, description: 'A time off type\'s id.' }, startDate: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD.' }, endDate: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD, inclusive.' }, amount: { in: 'body', type: 'number', required: true, description: 'The whole range\'s amount in the type\'s unit, split evenly across its days with default hours.' }, employeeNote: { in: 'body', type: 'string', description: 'At most 1024 characters.' } }, result: request },
    'timeOffTypes.list': { docs: `${ref}/list-time-off-types.md`, path: '/meta/time_off/types', result: { timeOffTypes: [{ id: 'string', 'name?': 'string', 'units?': 'string' }] } },
  },
});
