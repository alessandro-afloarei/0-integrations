import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryInt, queryStr } from '../catalogue-helpers.js';
const v1 = 'https://developer.todoist.com/api/v1';
const task = { id: 'string', content: 'string', checked: 'boolean', project_id: 'string', 'parent_id?': 'string', 'added_at?': 'string', 'updated_at?': 'string' } as const;
export const todoist = defineProvider({
  id: 'todoist', name: 'Todoist', docs: `${v1}/authorization.md`, categories: ['tasks'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'For your own Todoist account, from your integrations settings: an app for other people connects with the OAuth 2 sign-in, as Todoist requires.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.todoist.com/oauth/authorize', tokenUrl: 'https://api.todoist.com/oauth/access_token', scopeSeparator: ',' }, { kind: 'key' }],
  scopes: { default: ['data:read_write'], requireGranted: true },
  revoke: { client: { url: 'https://api.todoist.com/api/v1/revoke', token: 'access', body: { token: '{token}' }, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://api.todoist.com/api/v1', retry: { wait: { path: 'error_extra.retry_after', unit: 's' } } },
  identify: { request: { path: '/user' }, id: 'id', name: ['full_name', 'email'] },
  errors: { detail: 'error_tag' },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  webhook: { kind: 'hmac', header: 'x-todoist-hmac-sha256', encoding: 'base64' },
  operations: {
    'tasks.list': { docs: `${v1}/tasks.md`, path: '/tasks', paging: 'cursor', records: 'results', params: { project_id: queryStr, limit: queryInt }, result: { results: [task] } },
    'tasks.get': { docs: `${v1}/tasks.md`, path: '/tasks/{task_id}', notFound: 'null', params: { task_id: pathStr }, result: task },
    'tasks.create': { docs: `${v1}/tasks.md`, method: 'POST', path: '/tasks', params: { content: bodyReq, description: bodyStr, project_id: bodyStr, parent_id: bodyStr }, result: task },
    'tasks.update': { docs: `${v1}/tasks.md`, method: 'POST', path: '/tasks/{task_id}', params: { task_id: pathStr, content: bodyStr, description: bodyStr }, result: task },
    'projects.list': { docs: `${v1}/projects.md`, path: '/projects', paging: 'cursor', records: 'results', params: { limit: queryInt }, result: { results: [{ id: 'string', name: 'string', is_archived: 'boolean', 'parent_id?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] } },
  },
});
