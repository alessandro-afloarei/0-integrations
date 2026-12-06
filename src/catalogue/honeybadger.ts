import { defineProvider } from '../catalogue.js';
import { bodyBool, pathStr, queryInt } from '../catalogue-helpers.js';
const fault = { id: 'string', project_id: 'string', message: 'string', 'resolved?': 'boolean', 'ignored?': 'boolean', created_at: 'string', 'last_notice_at?': 'string', links: { web: 'string' } } as const;
const faults = 'https://docs.honeybadger.io/api/v3/faults';
const hosts = ['app.honeybadger.io', 'eu-app.honeybadger.io'] as const;
export const honeybadger = defineProvider({
  id: 'honeybadger', name: 'Honeybadger', docs: 'https://docs.honeybadger.io/api/v3/authentication/', categories: ['monitoring'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'app.honeybadger.io', help: 'Where the account is hosted: the US (app.honeybadger.io) or the EU (eu-app.honeybadger.io).' }, { name: 'apiToken', title: 'API token', secret: true, help: 'A user (hbu_) or account (hba_) API token, not the API v2 personal auth token, with the faults:read, faults:write and projects:read scopes: each scope is checked on its own. A token can be limited to some projects and can expire.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v3', host: hosts, retry: {} },
  identify: { request: { path: '/token' }, id: 'data.account_id', name: 'data.name' },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  errors: { detail: 'error.code' },
  webhook: { kind: 'token', header: 'honeybadger-token' },
  operations: {
    'faults.list': { docs: `${faults}/list-faults/`, path: '/projects/{project_id}/faults', paging: 'next', params: { project_id: pathStr, per_page: queryInt }, records: 'data', result: { data: [fault] } },
    'faults.get': { docs: `${faults}/get-fault/`, path: '/projects/{project_id}/faults/{fault_id}', notFound: 'null', params: { project_id: pathStr, fault_id: pathStr }, result: { data: fault } },
    'faults.update': { docs: `${faults}/update-fault/`, method: 'PATCH', path: '/projects/{project_id}/faults/{fault_id}', params: { project_id: pathStr, fault_id: pathStr, resolved: bodyBool, ignored: bodyBool }, result: { data: fault } },
    'projects.list': { docs: 'https://docs.honeybadger.io/api/v3/projects/list-projects/', path: '/projects', paging: 'next', params: { per_page: queryInt }, records: 'data', result: { data: [{ id: 'string', account_id: 'string', name: 'string', created_at: 'string', links: { web: 'string' } }] } },
  },
});
