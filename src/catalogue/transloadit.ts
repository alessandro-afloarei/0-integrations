import { defineProvider } from '../catalogue.js';

/** Transloadit: OAuth 2 on one Workspace, its client registered once by the app's developer through Dynamic Client
 * Registration, or a Workspace's Auth Key and secret exchanged for a token; both scopes are asked, as the help says.
 * An asset's `thumbhash` is left out. Lists are one page each: the cursor rides in `params`. */
const ref = 'https://transloadit.com/docs/api';
const scope = 'dam:read dam:write';
const asset = { asset_id: 'string', 'version_id?': 'string', 'path?': 'string', 'mime?': 'string', 'size?': 'integer',
  'sha256?': 'string', 'workspace?': 'string' } as const;
// "You can omit auth.key in params, but the params envelope is still required for endpoints that expect it":
// https://transloadit.com/docs/api/authentication#using-the-token
const listParams = { params: { in: 'query', type: 'string', required: true, description: 'A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search).' } } as const;

export const transloadit = defineProvider({
  id: 'transloadit', name: 'Transloadit', docs: `${ref}/authentication`,
  categories: ['storage'],
  // `resource` asks a token for the REST API, not the MCP server: the token holds the scopes asked, narrowed to the
  // Workspace's Auth Key. The code is redeemed with PKCE (S256 only). Each refresh retires the refresh token sent,
  // unless the client holds a secret; a revoke follows RFC 7009.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://transloadit.com/c/oauth/authorize', tokenUrl: 'https://api2.transloadit.com/token',
    authorizeParams: { response_type: 'code', resource: 'https://api2.transloadit.com' },
    help: "Transloadit's Storage reads need write access too, so the app could also move and rename the files and folders of the Workspace you approve, and delete its assets." },
  // An Auth Key can be limited to some API endpoints: https://transloadit.com/docs/api/security
  { kind: 'token', fields: [{ name: 'authKey', title: 'Auth Key', help: 'An Auth Key you create in the Workspace\'s Console, allowed only the dam:read and dam:write scopes. A canceled Workspace cannot sign in with it.' },
    { name: 'authSecret', title: 'Auth Secret', secret: true, help: 'That Auth Key\'s secret. Keep it on your server.' }],
  request: { url: 'https://api2.transloadit.com/token', basic: ['{authKey}', '{authSecret}'],
    body: { grant_type: 'client_credentials', aud: 'api2', scope } } }],
  scopes: { default: ['dam:read', 'dam:write'] },
  revoke: { url: 'https://api2.transloadit.com/oauth/revoke', token: ['refresh', 'access'] },
  // Too many requests in 10 seconds from one client is a 429 with no wait stated:
  // https://transloadit.com/docs/api/rate-limiting
  http: { baseUrl: 'https://api2.transloadit.com', retry: { defaultWaitMs: 10_000 } },
  errors: { detail: 'error' },
  identify: { request: { path: '/dam/assets', query: { params: '{"limit":1}' } } },
  operations: {
    'assets.list': { docs: `${ref}/dam-assets-get`, path: '/dam/assets',
      params: listParams,
      result: { assets: [asset], 'next_cursor?': 'string', 'workspace?': 'string' } },
    'assets.get': { docs: `${ref}/dam-assets-asset-id-get`, path: '/dam/assets/{assetId}',
      params: { assetId: { in: 'path', type: 'string', required: true, description: '22 characters.' },
        params: { in: 'query', type: 'string', required: true, description: 'A JSON object, `{}` at least; `version_id` reads a retained version.' } },
      result: { asset } },
    'folders.list': { docs: `${ref}/dam-folders-get`, path: '/dam/folders',
      params: listParams,
      result: { folders: [{ path: 'string' }], 'next_cursor?': 'string' } },
  },
});
