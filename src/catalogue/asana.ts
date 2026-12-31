import { defineProvider, pathStr, queryStr } from '../catalogue-helpers.js';
const task = { gid: 'string', 'name?': 'string', 'completed?': 'boolean', 'parent?': { 'gid?': 'string' }, 'permalink_url?': 'string', 'created_at?': 'string', 'modified_at?': 'string' } as const;
const limit = { in: 'query', type: 'integer', required: true } as const;
const written = { 'name?': 'string', 'notes?': 'string', 'completed?': 'boolean' } as const;
const reference = 'https://developers.asana.com/reference';
export const asana = defineProvider({
  id: 'asana', name: 'Asana', docs: 'https://developers.asana.com/docs/oauth', categories: ['tasks'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true, help: 'For your own Asana account: an app for other people connects with the OAuth 2 sign-in, as Asana requires.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.asana.com/-/oauth_authorize', tokenUrl: 'https://app.asana.com/-/oauth_token', authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  scopes: { default: ['users:read', 'tasks:read', 'tasks:write', 'projects:read'] },
  revoke: { url: 'https://app.asana.com/-/oauth_revoke', token: ['refresh'] },
  http: { baseUrl: 'https://app.asana.com/api/1.0', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'data.gid', name: ['data.name', 'data.email'] },
  paging: { offset: { kind: 'cursor', next: 'next_page.offset', send: { query: 'offset' } } },
  operations: {
    'tasks.list': { docs: `${reference}/gettasks`, path: '/tasks', paging: 'offset', records: 'data', params: { project: { in: 'query', type: 'string', required: true }, modified_since: { in: 'query', type: 'string', description: 'ISO 8601, as 2012-02-22T02:06:58.158Z: only tasks modified since. Adding a story or a task to a project counts, a change to a subtask does not.' }, limit }, since: { param: 'modified_since' }, result: { data: [task] } },
    'tasks.get': { docs: `${reference}/gettask`, path: '/tasks/{task_gid}', notFound: 'null', params: { task_gid: pathStr }, result: { data: task } },
    'tasks.create': { docs: `${reference}/createtask`, method: 'POST', path: '/tasks', params: { data: { in: 'body', required: true, type: { ...written, 'projects?': ['string'], 'workspace?': 'string', 'parent?': 'string' } } }, result: { data: task } },
    'tasks.update': { docs: `${reference}/updatetask`, method: 'PUT', path: '/tasks/{task_gid}', params: { task_gid: pathStr, data: { in: 'body', required: true, type: written } }, result: { data: task } },
    'projects.list': { docs: `${reference}/getprojects`, path: '/projects', paging: 'offset', records: 'data', params: { workspace: queryStr, limit }, result: { data: [{ gid: 'string', 'name?': 'string' }] } },
  },
});
