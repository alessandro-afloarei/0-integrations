import { defineProvider } from '../catalogue.js';

/** Mux: an access token's ID and secret as HTTP Basic; a token reaches one environment, which identify reads. A Read
 * and Write token also deletes assets. An asset's playback ids, master and rendition links and tracks are left out. Its
 * terms let a token go only to "your employees or other authorized agents" (§3.1): an app the account holder connects
 * is one of those agents: https://www.mux.com/terms */
const ref = 'https://www.mux.com/docs/api-reference/video';
const asset = { id: 'string', 'status?': 'string', 'created_at?': 'string', 'duration?': 'number', 'aspect_ratio?': 'string',
  'resolution_tier?': 'string', 'upload_id?': 'string', 'master_access?': 'string' } as const;

export const mux = defineProvider({
  id: 'mux', name: 'Mux', docs: 'https://www.mux.com/docs/core/make-api-requests',
  categories: ['storage'],
  fields: [{ name: 'tokenId', title: 'Access token ID' },
    { name: 'tokenSecret', title: 'Access token secret', secret: true,
      help: 'An access token of the environment to connect, made by an admin in Settings > Access Tokens, with Mux Video Read and Write, which creating an asset or a direct upload needs and which can also delete assets; Read alone where the app only lists and reads assets. Mux lets a token go only to "your employees or other authorized agents": keep it on your server.' }],
  auth: [{ kind: 'key', send: { basic: ['{tokenId}', '{tokenSecret}'] } }],
  // A full bucket answers 429, to be retried "after your request bucket starts to refill"; buckets refill every second.
  http: { baseUrl: 'https://api.mux.com', retry: {} },
  identify: { request: { path: '/system/v1/whoami' }, id: 'data.environment_id', name: 'data.environment_name' },
  // The secret is the webhook endpoint's own; a delivery carries the asset whole, its playback ids included, and may
  // come twice: https://www.mux.com/docs/core/verify-webhook-signatures https://www.mux.com/webhook-spec.json
  webhook: { kind: 'hmac', header: 'mux-signature', signed: '{timestamp}.{body}', part: 'v1',
    timestamp: { part: 't', toleranceSeconds: 300 }, deliveryId: { body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  operations: {
    'assets.list': { docs: `${ref}/assets/list-assets`, path: '/video/v1/assets', paging: 'cursor', records: 'data',
      params: { limit: { in: 'query', type: 'integer', description: 'The page size, at most 100.' },
        upload_id: { in: 'query', type: 'string', description: 'Only the asset made from this direct upload.' } },
      result: { data: [asset] } },
    'assets.get': { docs: `${ref}/assets/get-asset`, path: '/video/v1/assets/{ASSET_ID}',
      params: { ASSET_ID: { in: 'path', type: 'string', required: true } }, result: { data: asset } },
    // Adds a new asset that Mux downloads from the address given, as it is given. `playback_policies` is `['signed']`
    // (its video, images and MP4 renditions play only with a token the app signs) or `[]`: "If no `playback_policies`
    // are set, the asset will have no playback IDs and will therefore not be playable." No accepted form is public.
    'assets.create': { docs: `${ref}/assets/create-asset`, method: 'POST', kind: 'write', path: '/video/v1/assets',
      params: { inputs: { in: 'body', type: [{ url: 'string' }], required: true, description: 'The file for Mux to download: one input whose `url` is its address.' },
        playback_policies: { in: 'body', type: ['signed'], required: true, description: '`signed`: playing the asset needs a token the app signs. An empty list leaves it with no playback id: not playable.' } },
      result: { data: asset } },
    // Makes an empty direct upload whose answer is a write credential: `url`, where the app sends the file's bytes,
    // valid for 3600 seconds (the default the entry keeps). Its asset gets no playback id, so it cannot be played.
    'uploads.create': { docs: `${ref}/direct-uploads/create-direct-upload`, method: 'POST', kind: 'write', path: '/video/v1/uploads',
      params: { cors_origin: { in: 'body', type: 'string', required: true, description: 'The origin of the browser that sends the file, for the URL\'s CORS headers.' } },
      result: { data: { id: 'string', 'url?': 'string', 'status?': 'string', 'timeout?': 'integer' } } },
  },
});
