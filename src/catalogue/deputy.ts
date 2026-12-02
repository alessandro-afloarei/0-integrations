import { defineProvider } from '../catalogue.js';

/** Deputy (API v1, Resource API) on OAuth 2, a client set up in Deputy's Once area from a trial install; the token
 * answer names the one install the person chose. Then the permanent token, for your own install, which can read what
 * the OAuth 2 help names. The entry declares none of it, no `join` and no `search` (a clause on any field). */
const ref = 'https://developer.deputy.com/reference';
const query = { max: { in: 'body', type: 'integer', description: '100 by default, at most 500.' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const timesheet = { Id: 'integer', 'Employee?': 'integer', 'Date?': 'string', 'StartTime?': 'integer', 'EndTime?': 'integer',
  'TotalTime?': 'number', 'OperationalUnit?': 'integer', 'TimeApproved?': 'boolean' } as const;
// An install is {install}.{geo}.deputy.com in the regions the pages name (AU, EU, UK, US; the reference adds NA), so
// a token never goes to another deputy.com host: https://developer.deputy.com/reference/listcompany-1
const installs = ['*.au.deputy.com', '*.eu.deputy.com', '*.uk.deputy.com', '*.us.deputy.com', '*.na.deputy.com'] as const;
const leave = { Id: 'integer', 'Employee?': 'integer', 'Company?': 'integer', 'LeaveRule?': 'integer', 'Start?': 'integer',
  'End?': 'integer', 'Status?': 'integer', 'Modified?': 'string' } as const;

export const deputy = defineProvider({
  id: 'deputy', name: 'Deputy', docs: 'https://developer.deputy.com/docs/using-oauth-20',
  categories: ['hr'],
  // The exchange and the refresh send `scope` and `redirect_uri` again. Each refresh returns a new refresh token, which
  // replaces the old: https://developer.deputy.com/docs/using-oauth-20
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://once.deputy.com/my/oauth/login',
    tokenUrl: 'https://once.deputy.com/my/oauth/access_token', refreshUrl: 'https://{endpoint}/oauth/access_token',
    authorizeParams: { response_type: 'code' }, repeat: ['scope', 'redirect_uri'],
    help: "It acts in your Deputy install with your user's access, reading and posting data, which can include employees' dates of birth, genders, home addresses, pay rates and labor costs." },
  // The permanent token, made on the install itself: https://developer.deputy.com/docs/using-a-permanent-token
  { kind: 'key', fields: [{ name: 'host', title: 'Install address',
    help: 'Your Deputy install\'s address, such as acme.au.deputy.com: the name and the region in the address you sign in at.' },
  { name: 'accessToken', title: 'Permanent token', secret: true,
    help: 'For your own Deputy install: an admin adds an OAuth client in the admin area of the install, at https://{install}.{geo}.deputy.com/exec/devapp/oauth_clients, then Get an Access Token on its page (shown once). It reads as the user who made it.' }],
  http: { baseUrl: 'https://{host}/api/v1', host: installs }, save: {} }],
  scopes: { default: ['longlife_refresh_token'], requireGranted: true },
  save: { endpoint: 'tokenAnswer.endpoint' },
  // No revoke: its OAuth page documents none an app can call: https://developer.deputy.com/docs/using-oauth-20
  http: { baseUrl: 'https://{endpoint}/api/v1', host: installs },
  // "Who am i": no page documents its answer's keys, so it checks the token alone.
  identify: { request: { path: '/me' } },
  // Lists page by `start`, from 0: https://developer.deputy.com/reference/searchemployee-1
  paging: { query: { kind: 'offset', send: { body: 'start' } } },
  // No webhook: its signature is for Enterprise installs and its encoding is not stated:
  // https://developer.deputy.com/docs/webhook-overview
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
