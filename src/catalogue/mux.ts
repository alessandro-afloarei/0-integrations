import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://www.mux.com/docs/api-reference/video';
const asset = { id: 'string', 'status?': 'string', 'created_at?': 'string', 'duration?': 'number', 'aspect_ratio?': 'string', 'resolution_tier?': 'string', 'upload_id?': 'string', 'master_access?': 'string' } as const;
export const mux = defineProvider({
  id: 'mux', name: 'Mux', docs: 'https://www.mux.com/docs/core/make-api-requests', categories: ['storage'],
  fields: [{ name: 'tokenId', title: 'Access token ID' }, { name: 'tokenSecret', title: 'Access token secret', secret: true, help: 'An access token of the environment to connect, made by an admin in Settings > Access Tokens, with Mux Video Read and Write, which creating an asset or a direct upload needs and which can also delete assets; Read alone where the app only lists and reads assets. Mux lets a token go only to "your employees or other authorized agents": keep it on your server.' }],
  auth: [{ kind: 'key', send: { basic: ['{tokenId}', '{tokenSecret}'] } }],
  http: { baseUrl: 'https://api.mux.com', retry: {} },
  identify: { request: { path: '/system/v1/whoami' }, id: 'data.environment_id', name: 'data.environment_name' },
  webhook: { kind: 'hmac', header: 'mux-signature', signed: '{timestamp}.{body}', part: 'v1', timestamp: { part: 't', toleranceSeconds: 300 }, deliveryId: { body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  operations: {
    'assets.list': { docs: `${ref}/assets/list-assets`, path: '/video/v1/assets', paging: 'cursor', records: 'data', params: { limit: { in: 'query', type: 'integer', description: 'The page size, at most 100.' }, upload_id: { in: 'query', type: 'string', description: 'Only the asset made from this direct upload.' } }, result: { data: [asset] } },
    'assets.get': { docs: `${ref}/assets/get-asset`, path: '/video/v1/assets/{ASSET_ID}', params: { ASSET_ID: pathStr }, result: { data: asset } },
    'assets.create': { docs: `${ref}/assets/create-asset`, method: 'POST', kind: 'write', path: '/video/v1/assets', params: { inputs: { in: 'body', type: [{ url: 'string' }], required: true, description: 'The file for Mux to download: one input whose `url` is its address.' }, playback_policies: { in: 'body', type: ['signed'], required: true, description: '`signed`: playing the asset needs a token the app signs. An empty list leaves it with no playback id: not playable.' } }, result: { data: asset } },
    'uploads.create': { docs: `${ref}/direct-uploads/create-direct-upload`, method: 'POST', kind: 'write', path: '/video/v1/uploads', params: { cors_origin: { in: 'body', type: 'string', required: true, description: 'The origin of the browser that sends the file, for the URL\'s CORS headers.' } }, result: { data: { id: 'string', 'url?': 'string', 'status?': 'string', 'timeout?': 'integer' } } },
  },
});
