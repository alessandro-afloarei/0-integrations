import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://yandex.ru/dev/yandex-360/disk/rest/en/reference';
const limit = { limit: { in: 'query', type: 'integer', description: '20 by default.' } } as const;
const resource = { path: 'string', 'name?': 'string', 'type?': 'string', 'size?': 'integer', 'mime_type?': 'string', 'created?': 'string', 'modified?': 'string' } as const;
export const yandexdisk = defineProvider({
  id: 'yandexdisk', name: 'Yandex Disk', docs: 'https://yandex.ru/dev/id/doc/en/codes/code-url', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.yandex.com/authorize', tokenUrl: 'https://oauth.yandex.com/token', scopeSeparator: ',', authorizeParams: { response_type: 'code' }, send: { header: 'authorization', value: 'OAuth {token}' }, help: 'It can read every file on your Yandex Disk, its contents included, and information about your Disk.' }],
  scopes: { default: ['cloud_api:disk.read', 'cloud_api:disk.info'] },
  http: { baseUrl: 'https://cloud-api.yandex.net/v1/disk', bases: { login: 'https://login.yandex.ru' }, headers: { accept: 'application/json', 'content-type': 'application/json' } },
  identify: { request: { base: 'login', path: '/info' }, id: 'id', name: 'login' },
  errors: { detail: 'error' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'items' } },
  operations: {
    'resources.list': { docs: `${ref}/all-files`, path: '/resources/files', paging: 'offset', records: 'items', params: limit, result: { items: [resource] } },
    'resources.get': { docs: `${ref}/meta`, path: '/resources', params: { path: { in: 'query', type: 'string', required: true, description: 'The resource\'s path from the Disk\'s root: `/foo` or `disk:/foo`.' }, ...limit, offset: { in: 'query', type: 'integer', description: 'The folder\'s children skipped, from 0.' } }, result: { ...resource, '_embedded?': { 'items?': [resource], 'limit?': 'integer', 'offset?': 'integer', 'total?': 'integer' } } },
    'space.get': { docs: `${ref}/capacity`, path: '/', result: { 'total_space?': 'integer', 'used_space?': 'integer', 'trash_size?': 'integer' } },
  },
});
