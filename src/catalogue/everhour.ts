import { defineProvider } from '../catalogue.js';

/** Everhour on OAuth 2.1, a public client the app registers itself by Dynamic Client Registration (no scopes, no
 * per-token revoke), or a person's API key for their own account; both act as that person, with their role. Either can
 * also read members' hourly cost and bill rates, which the entry declares none of. Deliveries are unsigned:
 * https://developers.everhour.com/webhooks.md */
const ref = 'https://developers.everhour.com/api-reference';
const record = { id: 'number', time: 'number', user: 'number', date: 'string', 'task?': { id: 'string', name: 'string' },
  'comment?': 'string', 'isLocked?': 'boolean', 'createdAt?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Items per page.' } } as const;

export const everhour = defineProvider({
  id: 'everhour', name: 'Everhour', docs: 'https://developers.everhour.com/oauth-reference.md',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Everhour account: the API key at the bottom of your profile page. An app that acts for other people connects with the OAuth sign-in. The key acts as you, with your role.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.everhour.com/oauth/authorize', tokenUrl: 'https://api.everhour.com/oauth/token',
    clientAuth: 'none', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'x-api-key' } }],
  // Everhour has no OAuth scopes: access follows the person's role.
  scopes: { default: [] },
  // A 429 carries `Retry-After` in seconds: https://developers.everhour.com/rate-limits.md
  http: { baseUrl: 'https://api.everhour.com', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['name', 'email'] },
  // Pages count from 1 over bare arrays: https://developers.everhour.com/pagination.md
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'users.list': { docs: `${ref}/users/get-all-users`, path: '/team/users',
      params: { query: { in: 'query', type: 'string', description: 'A name or an email.' }, ...limit },
      result: [{ id: 'number', name: 'string', email: 'string', role: 'string', status: 'string', type: 'string',
        createdAt: 'string' }] },
    'projects.list': { docs: `${ref}/projects/get-all-projects`, path: '/projects', paging: 'page',
      params: { query: { in: 'query', type: 'string', description: 'A name.' }, ...limit },
      result: [{ id: 'string', name: 'string', 'client?': 'number', 'type?': 'string', 'workspaceName?': 'string' }] },
    'clients.list': { docs: `${ref}/clients/get-all-clients`, path: '/clients',
      params: { query: { in: 'query', type: 'string', description: 'A name.' } },
      result: [{ id: 'number', name: 'string' }] },
    'timeRecords.list': { docs: `${ref}/time-records/get-all-time-records`, path: '/team/time', paging: 'page',
      params: { from: { in: 'query', type: 'string', description: 'The first date; only the current day when from and to are left out.' },
        to: { in: 'query', type: 'string', description: 'The last date.' },
        limit: { in: 'query', type: 'integer', description: 'Items per page, at most 50000.' } },
      result: [record] },
    // Records time (in seconds) for a person on a task and a date. An upsert: one record exists per person, date and
    // task, so posting the same three again sets that record's duration. It moves no money.
    'timeRecords.create': { docs: `${ref}/time-records/add-time`, kind: 'write', method: 'POST', path: '/time',
      params: { time: { in: 'body', type: 'integer', required: true, description: 'Seconds.' },
        date: { in: 'body', type: 'string', description: 'YYYY-MM-DD.' }, task: { in: 'body', type: 'string', description: 'A task id.' },
        user: { in: 'body', type: 'integer', description: 'A member id.' }, comment: { in: 'body', type: 'string' } },
      result: record },
    'assignments.list': { docs: `${ref}/schedule/get-all-assignments`, path: '/resource-planner/assignments',
      params: { type: { in: 'query', type: 'string', enum: ['time-off', 'assignment'], description: 'time-off lists time off.' },
        from: { in: 'query', type: 'string' }, to: { in: 'query', type: 'string' },
        project: { in: 'query', type: 'string', description: 'A project id.' } },
      result: [{ id: 'number', 'user?': 'number', 'project?': 'string', 'type?': 'string', 'startDate?': 'string',
        'endDate?': 'string', 'time?': 'number', 'days?': 'number' }] },
    'timeOffTypes.list': { docs: `${ref}/time-off/get-time-off-types`, path: '/resource-planner/time-off-types',
      result: [{ id: 'number', 'name?': 'string', 'color?': 'string' }] },
  },
});
