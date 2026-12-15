import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://developer.box.com/reference';
const file = { file_id: { in: 'path', type: 'string', required: true, description: "The file's id, as its web address shows it." } } as const;
export const box = defineProvider({
  id: 'box', name: 'Box', docs: 'https://developer.box.com/guides/authentication/oauth2/without-sdk', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://account.box.com/api/oauth2/authorize', tokenUrl: 'https://api.box.com/oauth2/token', authorizeParams: { response_type: 'code' }, help: 'It can see all the files and folders you can reach in Box, but not download their content. A Box Admin or Co-Admin may have to enable the app first.' }],
  scopes: { default: ['root_readonly'] },
  revoke: { client: { url: 'https://api.box.com/oauth2/revoke', token: 'refresh', body: { client_id: '{clientId}', client_secret: '{clientSecret}', token: '{token}' } } },
  http: { baseUrl: 'https://api.box.com/2.0', retry: {} },
  errors: { detail: 'code' },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['name', 'login'] },
  paging: { marker: { kind: 'cursor', next: 'next_marker', send: { query: 'marker' } } },
  webhook: { kind: 'hmac', header: 'box-signature-primary', signed: '{body}{timestamp}', encoding: 'base64', timestamp: { header: 'box-delivery-timestamp', unit: 'iso8601', toleranceSeconds: 600 }, deliveryId: { body: ['id'] } },
  operations: {
    'items.list': { docs: `${ref}/get-folders-id-items`, path: '/folders/{folder_id}/items', paging: 'marker', records: 'entries', params: { folder_id: { in: 'path', type: 'string', required: true, description: 'The folder\'s id; `0` is the root.' }, usemarker: { in: 'query', type: 'true', required: true, description: 'Pages by marker.' }, limit: { in: 'query', type: 'integer', description: 'At most 1000.' } }, result: { 'entries?': [{ id: 'string', type: 'string', 'name?': 'string', 'etag?': 'string', 'sha1?': 'string' }] } },
    'files.get': { docs: `${ref}/get-files-id`, path: '/files/{file_id}', params: file, result: { id: 'string', type: 'string', 'name?': 'string', 'size?': 'integer', 'sha1?': 'string', 'created_at?': 'string', 'modified_at?': 'string', 'parent?': { id: 'string' } } },
    'versions.list': { docs: `${ref}/get-files-id-versions`, path: '/files/{file_id}/versions', params: { ...file, limit: { in: 'query', type: 'integer', description: 'At most 1000.' }, offset: { in: 'query', type: 'integer', description: '0 by default; at most 10000.' } }, result: { 'total_count?': 'integer', 'entries?': [{ id: 'string', type: 'string', 'sha1?': 'string', 'name?': 'string', 'size?': 'integer', 'created_at?': 'string', 'modified_at?': 'string', 'version_number?': 'string' }] } },
  },
});
