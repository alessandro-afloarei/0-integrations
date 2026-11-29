import { defineProvider } from '../catalogue.js';

/** Deputy (API v1, Resource API) on a permanent token, on the install's own host. The token can also read dates of
 * birth, genders, home addresses, pay rates and labor costs; the entry declares none, and no `join`. A webhook's
 * signature is for Enterprise installs and its encoding is not stated:
 * https://developer.deputy.com/docs/webhook-overview */
const ref = 'https://developer.deputy.com/reference';
const query = { search: { in: 'body', type: 'unknown',
  description: 'Search clauses keyed by any id, each { field, data, type }, such as {"s1":{"field":"Id","data":1,"type":"eq"}}.' },
max: { in: 'body', type: 'integer', description: '100 by default, at most 500.' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const timesheet = { Id: 'integer', 'Employee?': 'integer', 'Date?': 'string', 'StartTime?': 'integer', 'EndTime?': 'integer',
  'TotalTime?': 'number', 'OperationalUnit?': 'integer', 'TimeApproved?': 'boolean' } as const;
const leave = { Id: 'integer', 'Employee?': 'integer', 'Company?': 'integer', 'LeaveRule?': 'integer', 'Start?': 'integer',
  'End?': 'integer', 'Status?': 'integer', 'Modified?': 'string' } as const;

export const deputy = defineProvider({
  id: 'deputy', name: 'Deputy', docs: 'https://developer.deputy.com/docs/using-a-permanent-token',
  categories: ['hr'],
  fields: [{ name: 'host', title: 'Install address',
    help: 'Your Deputy install\'s address, such as acme.au.deputy.com: the name and the region in the address you sign in at.' },
  { name: 'accessToken', title: 'Permanent token', secret: true,
    help: 'For your own Deputy install: an admin adds an OAuth client in the admin area of the install, at https://{install}.{geo}.deputy.com/exec/devapp/oauth_clients, then Get an Access Token on its page (shown once). It reads as the user who made it.' }],
  auth: [{ kind: 'key' }],
  // An install is {install}.{geo}.deputy.com in the regions the pages name (AU, EU, UK, US; the reference adds NA), so
  // the token never goes to another deputy.com host: https://developer.deputy.com/reference/listcompany-1
  http: { baseUrl: 'https://{host}/api/v1',
    host: ['*.au.deputy.com', '*.eu.deputy.com', '*.uk.deputy.com', '*.us.deputy.com', '*.na.deputy.com'] },
  // "Who am i": no page documents its answer's keys, so it checks the token alone.
  identify: { request: { path: '/me' } },
  // Lists page by `start`, from 0: https://developer.deputy.com/reference/searchemployee-1
  paging: { query: { kind: 'offset', send: { body: 'start' } } },
  operations: {
    'employees.list': { docs: `${ref}/searchemployee-1`, method: 'POST', kind: 'read', path: '/resource/Employee/QUERY',
      paging: 'query', params: query,
      result: [{ Id: 'integer', 'FirstName?': 'string', 'LastName?': 'string', 'DisplayName?': 'string', 'Active?': 'boolean',
        'Company?': 'integer', 'UserId?': 'integer', 'Modified?': 'string' }] },
    'timesheets.list': { docs: `${ref}/searchtimesheet-1`, method: 'POST', kind: 'read', path: '/resource/Timesheet/QUERY',
      paging: 'query', params: query, result: [timesheet] },
    'timesheets.get': { docs: `${ref}/gettimesheetbyid-1`, path: '/resource/Timesheet/{id}', params: id, result: timesheet },
    'rosters.list': { docs: `${ref}/searchroster-1`, method: 'POST', kind: 'read', path: '/resource/Roster/QUERY',
      paging: 'query', params: query,
      result: [{ Id: 'integer', 'Employee?': 'integer', 'Date?': 'string', 'StartTime?': 'integer', 'EndTime?': 'integer',
        'OperationalUnit?': 'integer', 'Published?': 'boolean', 'Open?': 'boolean' }] },
    'leaveRequests.list': { docs: `${ref}/searchleave-1`, method: 'POST', kind: 'read', path: '/resource/Leave/QUERY',
      paging: 'query', params: query, result: [leave] },
    'leaveRequests.get': { docs: `${ref}/getleavebyid-1`, path: '/resource/Leave/{id}', params: id, result: leave },
    // Creates a leave request for the employee named, with no status: it awaits a manager's approval, which its
    // approvers see, before it affects timesheets or leave balances.
    'leaveRequests.create': { docs: 'https://developer.deputy.com/docs/adding-a-leave-request-for-an-employee', kind: 'write',
      method: 'POST', path: '/resource/Leave',
      params: { Employee: { in: 'body', type: 'integer', required: true, description: 'The employee requesting leave.' },
        LeaveRule: { in: 'body', type: 'integer', required: true, description: 'The leave rule (type), from leaveRules.list.' },
        Company: { in: 'body', type: 'integer', required: true,
          description: 'The location the leave is applied against for unavailability and timesheets, from locations.list.' },
        DateStart: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        Start: { in: 'body', type: 'integer', required: true, description: 'The start time, a Unix timestamp.' },
        DateEnd: { in: 'body', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        End: { in: 'body', type: 'integer', required: true, description: 'The end time, a Unix timestamp.' },
        Comment: { in: 'body', type: 'string', required: true, description: 'The employee\'s comment to the manager.' } },
      result: leave },
    'leaveRules.list': { docs: `${ref}/listleaverules-1`, path: '/resource/LeaveRules',
      result: [{ Id: 'integer', 'Name?': 'string', 'Visible?': 'boolean', 'Modified?': 'string' }] },
    'locations.list': { docs: `${ref}/listcompany-1`, path: '/resource/Company',
      result: [{ Id: 'integer', 'Code?': 'string', 'CompanyName?': 'string', 'Active?': 'boolean', 'Modified?': 'string' }] },
  },
});
