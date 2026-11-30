import { defineProvider } from '../catalogue.js';

/** Box on a person's own grant, `root_readonly`; downloading content needs `root_readwrite`, which also changes
 * collaborations, so it is not asked. No `as-user` header is sent. `shared_link`, `download_url`,
 * `authenticated_download_url`, `expiring_embed_link` and a web link's `url` are left out. */
const ref = 'https://developer.box.com/reference';
const file = { file_id: { in: 'path', type: 'string', required: true, description: "The file's id, as its web address shows it." } } as const;

export const box = defineProvider({
  id: 'box', name: 'Box', docs: 'https://developer.box.com/guides/authentication/oauth2/without-sdk',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://account.box.com/api/oauth2/authorize', tokenUrl: 'https://api.box.com/oauth2/token',
    authorizeParams: { response_type: 'code' },
    help: 'It can see all the files and folders you can reach in Box, but not download their content. If the app is unpublished, a Box Admin or Co-Admin may have to enable it first.' }],
  scopes: { default: ['root_readonly'] },
  // "Revoking either token also invalidates the other token in the same pair":
  // https://developer.box.com/guides/authentication/tokens/revoke
  revoke: { client: { url: 'https://api.box.com/oauth2/revoke', token: 'refresh',
    body: { client_id: '{clientId}', client_secret: '{clientSecret}', token: '{token}' } } },
  // A 429's `retry-after` is in seconds: https://developer.box.com/guides/api-calls/permissions-and-errors/rate-limits
  http: { baseUrl: 'https://api.box.com/2.0', retry: {} },
  errors: { detail: 'code' },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['name', 'login'] },
  // The last page's `next_marker` is null: https://developer.box.com/guides/api-calls/pagination/marker-based
  paging: { marker: { kind: 'cursor', next: 'next_marker', send: { query: 'marker' } } },
  // Signed over the body and then the delivery's timestamp, which must be at most ten minutes old:
  // https://developer.box.com/guides/webhooks/v2/signatures-v2
  // The body's `id`: "When Box retries a webhook, this ID does not change":
  // https://developer.box.com/guides/webhooks/v2
  webhook: { kind: 'hmac', header: 'box-signature-primary', signed: '{body}{timestamp}', encoding: 'base64',
    timestamp: { header: 'box-delivery-timestamp', unit: 'iso8601', toleranceSeconds: 600 }, deliveryId: { body: ['id'] } },
  operations: {
    'items.list': { docs: `${ref}/get-folders-id-items`, path: '/folders/{folder_id}/items', paging: 'marker', records: 'entries',
      params: { folder_id: { in: 'path', type: 'string', required: true, description: 'The folder\'s id; `0` is the root.' },
        usemarker: { in: 'query', type: 'true', required: true, description: 'Pages by marker.' },
        limit: { in: 'query', type: 'integer', description: 'At most 1000.' } },
      result: { 'entries?': [{ id: 'string', type: 'string', 'name?': 'string', 'etag?': 'string', 'sha1?': 'string' }] } },
    'files.get': { docs: `${ref}/get-files-id`, path: '/files/{file_id}', params: file,
      result: { id: 'string', type: 'string', 'name?': 'string', 'size?': 'integer', 'sha1?': 'string', 'created_at?': 'string',
        'modified_at?': 'string', 'parent?': { id: 'string' } } },
    // One page: Box asks the next offset to grow by the limit, not by the entries answered.
    'versions.list': { docs: `${ref}/get-files-id-versions`, path: '/files/{file_id}/versions',
      params: { ...file, limit: { in: 'query', type: 'integer', description: 'At most 1000.' },
        offset: { in: 'query', type: 'integer', description: '0 by default; at most 10000.' } },
      result: { 'total_count?': 'integer', 'entries?': [{ id: 'string', type: 'string', 'sha1?': 'string', 'name?': 'string',
        'size?': 'integer', 'created_at?': 'string', 'modified_at?': 'string', 'version_number?': 'string' }] } },
  },
});
