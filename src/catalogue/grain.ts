import { defineProvider } from '../catalogue.js';

/** Grain: OAuth 2 as a public client (its `client_id` the URL of the app's own Client ID Metadata Document, PKCE, no
 * secret), then a Personal Access Token, each Bearer, as the person; a client with a secret comes on manual request.
 * A 429 carries `Retry-After`: https://developers.grain.com/rate-limits.html. Hooks carry no signature. Recordings
 * also carry a share `url`, `thumbnail_url` and the people's emails; the entry declares none of them. */
const recording = { id: 'string', 'title?': 'string', 'start_datetime?': 'string', 'end_datetime?': 'string',
  'duration_ms?': 'integer', 'source?': 'string', 'media_type?': 'string', 'share_state?': 'string' } as const;
const ref = 'https://developers.grain.com/endpoints.html';

export const grain = defineProvider({
  id: 'grain', name: 'Grain', docs: 'https://developers.grain.com/authentication.html',
  categories: ['meetings'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true,
    help: "For your own Grain account: Grain's OAuth is for integrations other Grain users connect. Generate a Personal Access Token from Settings, Integrations, the API tab (not a Workspace Access Token). It acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks, and does not expire until you revoke it." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://grain.com/_/public-api/oauth2/authorize',
    tokenUrl: 'https://api.grain.com/_/public-api/oauth2/token', json: true, clientAuth: 'none',
    authorizeParams: { response_type: 'code' },
    help: 'The app acts as you, with the same access you have in Grain: it reads your recordings and their transcripts and downloads, and can rename, tag and share recordings, create, change and delete clips and playlists, add uploads and set up hooks.' },
  { kind: 'key' }],
  // No scope is sent: Grain then grants `personal`, the person's own access.
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call (only its manual tokens "can be revoked at any time"): https://developers.grain.com/authentication.html
  http: { baseUrl: 'https://api.grain.com/_/public-api/v2', headers: { 'public-api-version': '2026-10-01' }, retry: {} },
  identify: { request: { path: '/token-info' }, id: 'user_id', name: 'name' },
  paging: { cursor: { kind: 'cursor', next: 'cursor', send: { body: 'cursor' } } },
  operations: {
    'recordings.list': { docs: ref, method: 'POST', path: '/recordings', kind: 'read', paging: 'cursor', records: 'recordings',
      params: { filter: { in: 'body', type: { 'after_datetime?': 'string', 'before_datetime?': 'string', 'title_search?': 'string' },
        description: 'Recordings by their start time (ISO 8601) and by words in their title.' } },
      result: { recordings: [recording] } },
    'recordings.get': { docs: ref, method: 'POST', path: '/recordings/{recording_id}', kind: 'read',
      params: { recording_id: { in: 'path', type: 'string', required: true } }, result: recording },
    'transcripts.get': { docs: ref, path: '/recordings/{recording_id}/transcript',
      params: { recording_id: { in: 'path', type: 'string', required: true } },
      result: [{ 'speaker?': 'string', 'start?': 'integer', 'end?': 'integer', 'text?': 'string' }] },
  },
});
