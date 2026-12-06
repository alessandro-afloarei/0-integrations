import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const v1 = 'https://docs.jumpcloud.com/api/1.0/index.html#operation';
const hosts = ['console.jumpcloud.com', 'console.eu.jumpcloud.com', 'console.in.jumpcloud.com'] as const;
const byId = 'While paging, JumpCloud advises _id (or another field of unique values), so no record is missed or repeated.';
const user = { _id: 'string', 'email?': 'string', 'username?': 'string', 'firstname?': 'string', 'lastname?': 'string', 'state?': 'string', 'department?': 'string', 'jobTitle?': 'string' } as const;
export const jumpcloud = defineProvider({
  id: 'jumpcloud', name: 'JumpCloud', docs: 'https://docs.jumpcloud.com/api/1.0/index.html', categories: ['hr'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'console.jumpcloud.com', help: 'The data center that stores your org\'s data: console.jumpcloud.com (US), console.eu.jumpcloud.com (EU) or console.in.jumpcloud.com (India).' }, { name: 'apiKey', title: 'API key', secret: true, help: 'Your own administrator API key, from API Settings under your username at the top right of the Admin Console. It reaches everything your console account can see.' }, { name: 'orgId', title: 'Organization ID', optional: true, help: 'Only for a multi-tenant admin, whose connect is refused without it: the organization every call is made for, shown below its contact information on its Settings page. Leave it blank for a single organization.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://{apiHost}/api', host: hosts, headers: { 'x-org-id': '{orgId}' }, retry: {} },
  identify: { request: { path: '/v2/directories' } },
  paging: { users: { kind: 'offset', send: { query: 'skip' }, list: 'results', total: { entries: 'totalCount' } }, groups: { kind: 'offset', send: { query: 'skip' } } },
  operations: {
    'systemUsers.list': { docs: `${v1}/systemusers_list`, path: '/systemusers', paging: 'users', records: 'results', params: { limit: { in: 'query', type: 'integer', description: '10 by default.' }, sort: { in: 'query', type: 'string', description: `Space-separated fields to sort by, - first for descending. ${byId}` } }, result: { results: [user] } },
    'systemUsers.get': { docs: `${v1}/systemusers_get`, path: '/systemusers/{id}', params: { id: pathStr }, result: user },
    'userGroups.list': { docs: 'https://docs.jumpcloud.com/api/2.0/index.html#operation/groups_user_list', path: '/v2/usergroups', paging: 'groups', params: { limit: { in: 'query', type: 'integer', description: '10 by default, at most 100.' }, sort: { in: 'query', type: 'string', description: `Comma-separated fields to sort by, - first for descending. ${byId}` } }, result: [{ id: 'string', 'name?': 'string', 'description?': 'string', 'email?': 'string', 'type?': 'string' }] },
  },
});
