import { defineProvider } from '../catalogue.js';

/** Wistia: OAuth 2, which Wistia enables for an account on request, its permissions chosen on the app (`media:read`
 * covers these reads). Then the Account Owner's API token. Both reach every folder and media of the account. A media's
 * `assets`, `thumbnail` and `embedCode`, and a folder's `public_id` and `medias` link are left out. */
const ref = 'https://docs.wistia.com/reference';
// A media's `hashed_id` is its id in the API (`medias.get` takes it); it also builds the public HLS address of a media
// that is not protected. Its `archived` flag is left out.
const media = { id: 'integer', 'hashed_id?': 'string', 'name?': 'string', 'type?': 'string', 'status?': 'string',
  'created?': 'string', 'updated?': 'string', 'duration?': 'number' } as const;
const pageSize = { per_page: { in: 'query', type: 'integer', description: 'At most 100, also the default.' } } as const;

export const wistia = defineProvider({
  id: 'wistia', name: 'Wistia', docs: 'https://docs.wistia.com/docs/authenticating-with-oauth2',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.wistia.com/oauth/authorize', tokenUrl: 'https://api.wistia.com/oauth/token',
    authorizeParams: { response_type: 'code' }, help: "Only an account's Managers and Owners can authorize it." },
  { kind: 'key', fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'An API token the Account Owner makes in Account Settings > API, with the Read all folder and media data permission. It reaches every folder and media of the account.' }] }],
  scopes: { default: [] },
  // RFC 7009, the refresh token first (§2.1), at the server's `revocation_endpoint`:
  // https://api.wistia.com/.well-known/oauth-authorization-server
  revoke: { url: 'https://api.wistia.com/oauth/revoke', token: ['refresh', 'access'] },
  // Every call names the API version it reads: https://docs.wistia.com/docs/making-api-requests
  http: { baseUrl: 'https://api.wistia.com/modern', headers: { 'x-wistia-api-version': '2026-09' }, retry: {} },
  identify: { request: { path: '/folders', query: { per_page: '1' } } },
  // Each event of a delivery has its own `uuid`; a payload carries its media's URLs:
  // https://docs.wistia.com/docs/webhooks
  webhook: { kind: 'hmac', header: 'x-wistia-signature', deliveryId: { body: ['uuid'], each: 'events' } },
  // Pages are counted from 1, `page` 1 by default.
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'medias.list': { docs: `${ref}/get_medias`, path: '/medias', paging: 'page',
      params: { ...pageSize, folder_id: { in: 'query', type: 'string', description: "A folder's hashed id: only its media." } },
      result: [media] },
    'medias.get': { docs: `${ref}/get_medias-mediahashedid`, path: '/medias/{mediaHashedId}',
      params: { mediaHashedId: { in: 'path', type: 'string', required: true } }, result: media },
    'folders.list': { docs: `${ref}/get_folders`, path: '/folders', paging: 'page', params: pageSize,
      result: [{ id: 'integer', 'hashed_id?': 'string', 'name?': 'string', 'description?': 'string', 'media_count?': 'integer',
        'created?': 'string', 'updated?': 'string', 'public?': 'boolean' }] },
  },
});
