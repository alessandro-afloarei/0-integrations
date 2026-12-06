import { defineProvider } from '../catalogue.js';
import { queryStr } from '../catalogue-helpers.js';
const ref = 'https://developers.everhour.com/api-reference';
const record = { id: 'number', time: 'number', user: 'number', date: 'string', 'task?': { id: 'string', name: 'string' }, 'comment?': 'string', 'isLocked?': 'boolean', 'createdAt?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Items per page.' } } as const;
export const everhour = defineProvider({
  id: 'everhour', name: 'Everhour', docs: 'https://developers.everhour.com/oauth-reference.md', categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Everhour account: the API key at the bottom of your profile page. An app that acts for other people connects with the OAuth sign-in. The key acts as you, with your role.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.everhour.com/oauth/authorize', tokenUrl: 'https://api.everhour.com/oauth/token', clientAuth: 'none', authorizeParams: { response_type: 'code' }, help: "It acts as you, bound by your Everhour role, and can read what you can there, members' hourly costs (with the costs permission) and projects' billing rates included." }, { kind: 'key', send: { header: 'x-api-key' } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.everhour.com', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['name', 'email'] },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'users.list': { docs: `${ref}/users/get-all-users`, path: '/team/users', params: { query: { in: 'query', type: 'string', description: 'A name or an email.' }, ...limit }, result: [{ id: 'number', name: 'string', email: 'string', role: 'string', status: 'string', type: 'string', createdAt: 'string' }] },
    'projects.list': { docs: `${ref}/projects/get-all-projects`, path: '/projects', paging: 'page', params: { query: { in: 'query', type: 'string', description: 'A name.' }, ...limit }, result: [{ id: 'string', name: 'string', 'client?': 'number', 'type?': 'string', 'workspaceName?': 'string' }] },
    'clients.list': { docs: `${ref}/clients/get-all-clients`, path: '/clients', params: { query: { in: 'query', type: 'string', description: 'A name.' } }, result: [{ id: 'number', name: 'string' }] },
    'timeRecords.list': { docs: `${ref}/time-records/get-all-time-records`, path: '/team/time', paging: 'page', params: { from: { in: 'query', type: 'string', description: 'The first date; only the current day when from and to are left out.' }, to: { in: 'query', type: 'string', description: 'The last date.' }, limit: { in: 'query', type: 'integer', description: 'Items per page, at most 50000.' } }, result: [record] },
    'assignments.list': { docs: `${ref}/schedule/get-all-assignments`, path: '/resource-planner/assignments', params: { type: { in: 'query', type: 'string', enum: ['time-off', 'assignment'], description: 'time-off lists time off.' }, from: queryStr, to: queryStr, project: { in: 'query', type: 'string', description: 'A project id.' } }, result: [{ id: 'number', 'user?': 'number', 'project?': 'string', 'type?': 'string', 'startDate?': 'string', 'endDate?': 'string', 'time?': 'number', 'days?': 'number' }] },
    'timeOffTypes.list': { docs: `${ref}/time-off/get-time-off-types`, path: '/resource-planner/time-off-types', result: [{ id: 'number', 'name?': 'string', 'color?': 'string' }] },
  },
});
