import { defineProvider } from '../catalogue.js';
import { bodyStr, pathInt } from '../catalogue-helpers.js';
const item = { id: 'integer', 'project_id?': 'integer', 'title?': 'string', 'status?': 'string', 'first_occurrence_timestamp?': 'integer' } as const;
export const rollbar = defineProvider({
  id: 'rollbar', name: 'Rollbar', docs: 'https://docs.rollbar.com/reference/getting-started-1', categories: ['monitoring'],
  fields: [{ name: 'accessToken', title: 'Project access token', secret: true, help: 'A project access token with the read and write scopes, made in the project settings, under Project Access Tokens.' }],
  auth: [{ kind: 'key', send: { header: 'x-rollbar-access-token' } }],
  http: { baseUrl: 'https://api.rollbar.com/api/1', retry: { wait: { header: 'x-rate-limit-remaining-seconds', unit: 's' } } },
  identify: { request: { path: '/items' } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'result.items' } },
  operations: {
    'items.list': { docs: 'https://docs.rollbar.com/reference/list-all-items', path: '/items', paging: 'page', records: 'result.items', result: { result: { items: [item] } } },
    'items.get': { docs: 'https://docs.rollbar.com/reference/get-an-item-by-id', path: '/item/{itemid}', notFound: 'null', params: { itemid: pathInt }, result: { result: item } },
    'items.update': { docs: 'https://docs.rollbar.com/reference/update-an-item', method: 'PATCH', path: '/item/{itemid}', params: { itemid: pathInt, status: { in: 'body', type: 'string', enum: ['active', 'resolved', 'muted'] }, title: bodyStr }, result: { result: { 'status?': 'string', 'title?': 'string' } } },
  },
});
