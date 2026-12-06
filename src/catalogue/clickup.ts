import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryBool } from '../catalogue-helpers.js';
const task = { id: 'string', 'name?': 'string', 'status?': { 'status?': 'string' }, 'url?': 'string', 'date_created?': 'string', 'date_updated?': 'string', 'parent?': 'string', 'list?': { 'id?': 'string' } } as const;
const listId = { in: 'path', type: 'number', required: true } as const;
const fields = { name: bodyStr, status: bodyStr } as const;
export const clickup = defineProvider({
  id: 'clickup', name: 'ClickUp', docs: 'https://developer.clickup.com/docs/authentication', categories: ['tasks'],
  fields: [{ name: 'apiToken', title: 'Personal API token', secret: true, help: 'For your own ClickUp account: an app for other people connects with the OAuth 2 sign-in, as ClickUp requires.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.clickup.com/api', tokenUrl: 'https://api.clickup.com/api/v2/oauth/token' }, { kind: 'key', send: { header: 'authorization' } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.clickup.com/api/v2', retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  identify: { request: { path: '/user' }, id: 'user.id', name: ['user.username', 'user.email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'tasks', zeroBased: true } },
  errors: { detail: 'ECODE' },
  webhook: { kind: 'hmac', header: 'x-signature' },
  operations: {
    'tasks.list': { docs: 'https://developer.clickup.com/reference/gettasks', path: '/list/{list_id}/task', paging: 'page', params: { list_id: listId, subtasks: queryBool, include_closed: queryBool }, records: 'tasks', result: { tasks: [task] } },
    'tasks.get': { docs: 'https://developer.clickup.com/reference/gettask', path: '/task/{task_id}', params: { task_id: pathStr }, result: task },
    'tasks.create': { docs: 'https://developer.clickup.com/reference/createtask', method: 'POST', path: '/list/{list_id}/task', params: { list_id: listId, ...fields, name: bodyReq, parent: { in: 'body', type: 'string', nullable: true } }, result: task },
    'tasks.update': { docs: 'https://developer.clickup.com/reference/updatetask', method: 'PUT', path: '/task/{task_id}', params: { task_id: pathStr, ...fields, parent: bodyStr }, result: task },
    'lists.list': { docs: 'https://developer.clickup.com/reference/getlists', path: '/folder/{folder_id}/list', params: { folder_id: { in: 'path', type: 'number', required: true } }, result: { lists: [{ id: 'string', name: 'string', status: 'unknown', folder: { id: 'string' } }] } },
  },
});
