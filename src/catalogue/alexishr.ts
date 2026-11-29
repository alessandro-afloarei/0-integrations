import { defineProvider } from '../catalogue.js';

/** AlexisHR, now Simployer's HRM One API v1: an Access Token as Bearer, with owner permission on the account. It can
 * also read social security numbers, birth dates, bank accounts, home addresses and compensation; the entry declares
 * none and sends no `select` (it picks fields, those included). No rate limit stated. Spec and guide:
 * https://docs.simployer.com/api-docs-json */
const employee = { id: 'string', active: 'boolean', updated: 'string', 'firstName?': 'string', 'lastName?': 'string',
  'workEmail?': 'string', 'departmentId?': 'string', 'officeId?': 'string' } as const;
const leave = { id: 'string', employeeId: 'string', typeId: 'string', status: 'string', duration: 'string', startDate: 'string',
  endDate: 'string', 'archived?': 'boolean' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'How many records a page holds.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://docs.simployer.com/#operation';

export const alexishr = defineProvider({
  id: 'alexishr', name: 'AlexisHR', docs: 'https://docs.simployer.com/',
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true,
    help: 'From Access Tokens in AlexisHR (app.alexishr.com/access-tokens). It has owner permission on the account.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.alexishr.com/v1' },
  // No endpoint names the token's account: a credential check on the smallest companies read.
  identify: { request: { path: '/company', query: { limit: '1' } } },
  // Base64 HMAC-SHA256 of the body, `:` and `x-simployer-timestamp` (epoch milliseconds), keyed with the secret as
  // given (32 characters at least; with none set, deliveries go unsigned). No page asks a check of the timestamp or
  // states a window, so a replay of the same bytes verifies: an app dedupes on the signed `eventId`, as "any redelivery
  // of an event carries the same value". Employee events carry the employee's id, number, work email and name, an
  // onboarding its hire date, title and department, an offboarding its termination date:
  // https://docs.simployer.com/#tag/Webhooks
  webhook: { kind: 'hmac', header: 'x-simployer-signature', signed: '{body}:{timestamp}', encoding: 'base64',
    timestamp: { header: 'x-simployer-timestamp', unchecked: true }, deliveryId: { body: ['eventId'] } },
  // `offset` skips that many records; `total` is the number of all records for the call.
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'data', total: { entries: 'total' } } },
  operations: {
    'employees.list': { docs: `${ref}/getmanyEmployee`, path: '/employee', paging: 'offset', records: 'data', params: limit,
      result: { data: [employee] } },
    'employees.get': { docs: `${ref}/getEmployee`, path: '/employee/{id}', notFound: 'null', params: id, result: { data: employee } },
    'departments.list': { docs: `${ref}/getmanyDepartment`, path: '/department', paging: 'offset', records: 'data', params: limit,
      result: { data: [{ id: 'string', companyId: 'string', name: 'string', 'parentId?': 'string', 'description?': 'string' }] } },
    'offices.list': { docs: `${ref}/getmanyOffice`, path: '/office', paging: 'offset', records: 'data', params: limit,
      result: { data: [{ id: 'string', companyId: 'string', name: 'string', timezone: 'string' }] } },
    'leaves.list': { docs: `${ref}/getmanyLeave`, path: '/leave', paging: 'offset', records: 'data',
      params: { 'filters[employeeId]': { in: 'query', type: 'string', description: 'One employee\'s id.' }, ...limit },
      result: { data: [leave] } },
    'leaves.get': { docs: `${ref}/getLeave`, path: '/leave/{id}', notFound: 'null', params: id, result: { data: leave } },
    'leaveTypes.list': { docs: `${ref}/getmanyLeaveType`, path: '/leave-type', paging: 'offset', records: 'data', params: limit,
      result: { data: [{ id: 'string', name: 'string', kind: 'string', deductible: 'boolean', disabled: 'boolean',
        'archived?': 'boolean' }] } },
  },
});
