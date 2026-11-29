import { defineProvider } from '../catalogue.js';

/** The global host and the four regional ones: https://docs.clockify.me/#section/Regional-Server-Prefixes */
const hosts = ['api.clockify.me', 'euc1.clockify.me', 'use2.clockify.me', 'euw2.clockify.me', 'apse2.clockify.me'] as const;

/** Clockify (API v1) on a personal API key, which acts as its user in each workspace that user belongs to. The key can
 * also read members' hourly and cost rates and custom fields (a workspace may keep a tax id or demographics there); the
 * entry declares none. No page states a rate-limit status, and no page states how a webhook is signed:
 * https://clockify.me/help/administration/api-webhook-settings */
const ref = 'https://docs.clockify.me/#tag';
const workspaceId = { workspaceId: { in: 'path', type: 'string', required: true } } as const;
const pageSize = { 'page-size': { in: 'query', type: 'integer', description: 'Page size; 50 by default.' } } as const;
const interval = { 'start?': 'string', 'end?': 'string', 'duration?': 'string' } as const;
const timeEntry = { id: 'string', 'description?': 'string', 'projectId?': 'string', 'taskId?': 'string', 'userId?': 'string',
  'billable?': 'boolean', 'type?': 'string', 'timeInterval?': interval } as const;
const written = { description: { in: 'body', type: 'string' },
  start: { in: 'body', type: 'string', description: 'yyyy-MM-ddThh:mm:ssZ, in UTC.' },
  end: { in: 'body', type: 'string', description: 'yyyy-MM-ddThh:mm:ssZ, in UTC.' },
  projectId: { in: 'body', type: 'string' }, taskId: { in: 'body', type: 'string' }, billable: { in: 'body', type: 'boolean' },
  tagIds: { in: 'body', type: ['string'] } } as const;

export const clockify = defineProvider({
  id: 'clockify', name: 'Clockify', docs: 'https://docs.clockify.me/#section/Authentication',
  categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'api.clockify.me',
    help: 'Where the workspace\'s data is: the global host, or the EU (Germany), USA, UK or AU regional host.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'A key from Manage API keys in the Advanced tab of your Profile settings; a workspace on a subdomain needs a key generated for that workspace. It acts as you, with your role in each workspace. A Free workspace is limited to 30 requests an hour.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://{apiHost}/api/v1', host: hosts },
  identify: { request: { path: '/user' }, id: 'id', name: ['name', 'email'] },
  // Lists that take `page` and `pageSize` count pages from 1: https://docs.clockify.me/#section/Pagination. The time-off
  // list takes its `page` in the body (1 by default) and ends at `count`, "Total count of time off requests."
  paging: { page: { kind: 'page', send: { query: 'page' } },
    timeOff: { kind: 'page', send: { body: 'page' }, list: 'requests', total: { entries: 'count' } } },
  operations: {
    'workspaces.list': { docs: `${ref}/Workspace/operation/getWorkspacesOfUser`, path: '/workspaces',
      result: [{ id: 'string', 'name?': 'string' }] },
    'users.list': { docs: `${ref}/User/operation/getUsersOfWorkspace`, path: '/workspaces/{workspaceId}/users', paging: 'page',
      params: { ...workspaceId, 'include-roles': { in: 'query', type: 'string', required: true,
        description: 'true adds each user\'s manager role; the page marks it required, false by default.' },
      email: { in: 'query', type: 'string' }, name: { in: 'query', type: 'string' },
      status: { in: 'query', type: 'string', enum: ['PENDING', 'ACTIVE', 'DECLINED', 'INACTIVE', 'ALL'] }, ...pageSize },
      result: [{ id: 'string', 'name?': 'string', 'email?': 'string', 'status?': 'string', 'activeWorkspace?': 'string',
        'defaultWorkspace?': 'string' }] },
    'projects.list': { docs: `${ref}/Project/operation/getProjects`, path: '/workspaces/{workspaceId}/projects', paging: 'page',
      params: { ...workspaceId, name: { in: 'query', type: 'string' },
        archived: { in: 'query', type: 'boolean', description: 'true lists archived projects only; left out, both.' }, ...pageSize },
      result: [{ id: 'string', 'name?': 'string', 'archived?': 'boolean', 'billable?': 'boolean', 'public?': 'boolean',
        'workspaceId?': 'string' }] },
    'clients.list': { docs: `${ref}/Client/operation/getClients`, path: '/workspaces/{workspaceId}/clients', paging: 'page',
      params: { ...workspaceId, name: { in: 'query', type: 'string' },
        archived: { in: 'query', type: 'string', description: 'Whether to include archived clients.' }, ...pageSize },
      result: [{ id: 'string', 'name?': 'string', 'archived?': 'boolean', 'workspaceId?': 'string' }] },
    'timeEntries.list': { docs: `${ref}/Time-entry/operation/getTimeEntries`, path: '/workspaces/{workspaceId}/user/{userId}/time-entries',
      paging: 'page', params: { ...workspaceId, userId: { in: 'path', type: 'string', required: true },
        start: { in: 'query', type: 'string', description: 'yyyy-MM-ddThh:mm:ssZ.' },
        end: { in: 'query', type: 'string', description: 'yyyy-MM-ddThh:mm:ssZ.' },
        project: { in: 'query', type: 'string', description: 'A project id.' },
        description: { in: 'query', type: 'string', description: 'A term searched in the descriptions.' }, ...pageSize },
      result: [timeEntry] },
    'timeEntries.get': { docs: `${ref}/Time-entry/operation/getTimeEntry`, path: '/workspaces/{workspaceId}/time-entries/{id}',
      params: { ...workspaceId, id: { in: 'path', type: 'string', required: true } }, result: timeEntry },
    // Records a time entry for the key's user (left without an end, a running timer); it moves no money.
    'timeEntries.create': { docs: `${ref}/Time-entry/operation/createTimeEntry`, kind: 'write', method: 'POST',
      path: '/workspaces/{workspaceId}/time-entries',
      params: { ...workspaceId, ...written, type: { in: 'body', type: 'string', enum: ['REGULAR', 'BREAK'] },
        customFields: { in: 'body', type: [{ customFieldId: 'string', 'value?': 'unknown' }],
          description: 'Required where the workspace marks a time entry custom field required.' } },
      result: timeEntry },
    'timeOffRequests.list': { docs: `${ref}/Time-Off/operation/getTimeOffRequest`, method: 'POST', kind: 'read',
      path: '/workspaces/{workspaceId}/time-off/requests', paging: 'timeOff', records: 'requests',
      params: { ...workspaceId,
        start: { in: 'body', type: 'string', description: 'With end, periods within the range; both or neither.' },
        end: { in: 'body', type: 'string', description: 'With start, periods within the range; both or neither.' },
        statuses: { in: 'body', type: ['string'], description: 'PENDING, APPROVED, REJECTED or ALL.' },
        users: { in: 'body', type: ['string'], description: 'User ids; none lists every user\'s requests.' },
        pageSize: { in: 'body', type: 'integer', description: 'Page size; 50 by default.' } },
      result: { 'count?': 'integer', requests: [{ id: 'string', 'userId?': 'string', 'policyId?': 'string',
        'status?': { 'statusType?': 'string' }, 'timeOffPeriod?': { 'period?': { 'start?': 'string', 'end?': 'string' } },
        'timeUnit?': 'string', 'createdAt?': 'string' }] } },
    'timeOffPolicies.list': { docs: `${ref}/Policy/operation/findPoliciesForWorkspace`, path: '/workspaces/{workspaceId}/time-off/policies',
      paging: 'page', params: { ...workspaceId, name: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['ACTIVE', 'ARCHIVED', 'ALL'] }, ...pageSize },
      result: [{ id: 'string', 'name?': 'string', 'archived?': 'boolean', 'timeUnit?': 'string',
        'approve?': { 'requiresApproval?': 'boolean' } }] },
    'assignments.list': { docs: `${ref}/Scheduling/operation/getAllAssignments`, path: '/workspaces/{workspaceId}/scheduling/assignments/all',
      paging: 'page', params: { ...workspaceId, start: { in: 'query', type: 'string', required: true, description: 'yyyy-MM-ddThh:mm:ssZ.' },
        end: { in: 'query', type: 'string', required: true, description: 'yyyy-MM-ddThh:mm:ssZ.' }, ...pageSize },
      result: [{ id: 'string', 'userId?': 'string', 'projectId?': 'string', 'period?': { 'start?': 'string', 'end?': 'string' },
        'startTime?': 'string', 'hoursPerDay?': 'number', 'billable?': 'boolean' }] },
  },
});
