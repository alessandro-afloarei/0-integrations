import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://docs.wistia.com/reference';
const media = { id: 'integer', 'hashed_id?': 'string', 'name?': 'string', 'type?': 'string', 'status?': 'string', 'created?': 'string', 'updated?': 'string', 'duration?': 'number' } as const;
const pageSize = { per_page: { in: 'query', type: 'integer', description: 'At most 100, also the default.' } } as const;
export const wistia = defineProvider({
  id: 'wistia', name: 'Wistia', docs: 'https://docs.wistia.com/docs/authenticating-with-oauth2', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.wistia.com/oauth/authorize', tokenUrl: 'https://api.wistia.com/oauth/token', authorizeParams: { response_type: 'code' }, help: "Only an account's Managers and Owners can authorize it." }, { kind: 'key', fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'An API token the Account Owner makes in Account Settings > API, with the Read all folder and media data permission. It reaches every folder and media of the account.' }] }],
  scopes: { default: [] },
  revoke: { url: 'https://api.wistia.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.wistia.com/modern', headers: { 'x-wistia-api-version': '2026-09' }, retry: {} },
  identify: { request: { path: '/folders', query: { per_page: '1' } } },
  webhook: { kind: 'hmac', header: 'x-wistia-signature', deliveryId: { body: ['uuid'], each: 'events' } },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'medias.list': { docs: `${ref}/get_medias`, path: '/medias', paging: 'page', params: { ...pageSize, folder_id: { in: 'query', type: 'string', description: "A folder's hashed id: only its media." } }, result: [media] },
    'medias.get': { docs: `${ref}/get_medias-mediahashedid`, path: '/medias/{mediaHashedId}', params: { mediaHashedId: pathStr }, result: media },
    'folders.list': { docs: `${ref}/get_folders`, path: '/folders', paging: 'page', params: pageSize, result: [{ id: 'integer', 'hashed_id?': 'string', 'name?': 'string', 'description?': 'string', 'media_count?': 'integer', 'created?': 'string', 'updated?': 'string', 'public?': 'boolean' }] },
  },
});
