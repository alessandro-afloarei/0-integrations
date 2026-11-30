import { defineProvider } from '../catalogue.js';

/** Yandex Disk on Yandex ID's OAuth 2 (https://yandex.ru/dev/id/doc/en/register-client: an app "For user login"),
 * `cloud_api:disk.read` (no scope reads metadata alone) and `cloud_api:disk.info`. No write scope: no page says one
 * cannot publish a file. Answers also carry `preview`, `public_url`, `public_key` and `custom_properties`, a folder's
 * children too; none is declared. */
const ref = 'https://yandex.ru/dev/yandex-360/disk/rest/en/reference';
const limit = { limit: { in: 'query', type: 'integer', description: '20 by default.' } } as const;
// A resource's path is its key: no id is documented. Its `md5` is left out.
const resource = { path: 'string', 'name?': 'string', 'type?': 'string', 'size?': 'integer', 'mime_type?': 'string',
  'created?': 'string', 'modified?': 'string' } as const;

export const yandexdisk = defineProvider({
  id: 'yandexdisk', name: 'Yandex Disk', docs: 'https://yandex.ru/dev/id/doc/en/codes/code-url',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.yandex.com/authorize', tokenUrl: 'https://oauth.yandex.com/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code' }, send: { header: 'authorization', value: 'OAuth {token}' },
    help: 'It can read every file on your Yandex Disk, its contents included, and information about your Disk.' }],
  scopes: { default: ['cloud_api:disk.read', 'cloud_api:disk.info'] },
  // No revoke: Yandex revokes by request only a token issued for a device; a regular one stays active until the person
  // revokes it (https://yandex.ru/dev/id/doc/en/tokens/token-invalidate).
  http: { baseUrl: 'https://cloud-api.yandex.net/v1/disk', bases: { login: 'https://login.yandex.ru' },
    // "the Yandex Disk API only supports the `application/json` MIME type":
    // https://yandex.ru/dev/yandex-360/disk/rest/en/concepts/quickstart
    headers: { accept: 'application/json', 'content-type': 'application/json' } },
  // Yandex ID answers a token of any Yandex service with the user's id and login:
  // https://yandex.ru/dev/id/doc/en/user-information
  identify: { request: { base: 'login', path: '/info' }, id: 'id', name: 'login' },
  // https://yandex.ru/dev/yandex-360/disk/rest/en/reference/response-objects
  errors: { detail: 'error' },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'items' } },
  operations: {
    // Every file of the Disk, alphabetical, with no folders.
    'resources.list': { docs: `${ref}/all-files`, path: '/resources/files', paging: 'offset', records: 'items', params: limit,
      result: { items: [resource] } },
    // A file's or a folder's metadata, and one page of a non-empty folder's children under `_embedded`: no walk, since
    // an empty folder or a file answers no `_embedded`, so no list and no total.
    'resources.get': { docs: `${ref}/meta`, path: '/resources',
      params: { path: { in: 'query', type: 'string', required: true, description: 'The resource\'s path from the Disk\'s root: `/foo` or `disk:/foo`.' },
        ...limit, offset: { in: 'query', type: 'integer', description: 'The folder\'s children skipped, from 0.' } },
      result: { ...resource, '_embedded?': { 'items?': [resource], 'limit?': 'integer', 'offset?': 'integer', 'total?': 'integer' } } },
    'space.get': { docs: `${ref}/capacity`, path: '/',
      result: { 'total_space?': 'integer', 'used_space?': 'integer', 'trash_size?': 'integer' } },
  },
});
