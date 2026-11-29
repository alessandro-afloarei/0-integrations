import { defineProvider } from '../catalogue.js';

/** Air: OAuth 2 with PKCE for a person, on one workspace per connection, named in `x-air-workspace-id`. OAuth client
 * provisioning is handled by Air, which issues the client on request to its support. The token reaches what the person
 * can see; `assets.read` also reads original files. A version's `urls` (thumbnail and preview links) are left out.
 * Air's API key is one shared integration identity for a workspace, not a person: not a sign-in here. */
const ref = 'https://developer.air.inc/reference';
const asset = { id: 'string', 'coverVersion?': { 'id?': 'string', 'fileName?': 'string', 'ext?': 'string', 'type?': 'string',
  'size?': 'integer', 'createdAt?': 'string' } } as const;
const page = { parentBoardId: { in: 'query', type: 'string', description: 'Only the immediate children of this board.' },
  limit: { in: 'query', type: 'string', description: 'Records per page, at most 500.' } } as const;

export const air = defineProvider({
  id: 'air', name: 'Air', docs: 'https://developer.air.inc/page/public-api-oauth',
  categories: ['storage'],
  fields: [{ name: 'workspaceId', title: 'Workspace ID',
    help: 'The UUID of the Air workspace to reach. Air lists a person\'s workspaces (GET /v1/workspaces) only to a token with workspace.read, which this connection does not ask.' }],
  // A confidential client's id and secret in the form body; a refresh token is issued only to a client Air configures
  // for one.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.air.inc/oauth/consent', tokenUrl: 'https://auth.air.inc/oauth2/token',
    authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['assets.read', 'boards.read'] },
  // 15 requests a second, then a 429; back off from a second: https://developer.air.inc/docs/getting-started
  http: { baseUrl: 'https://api.air.inc/v1', headers: { 'x-air-workspace-id': '{workspaceId}' }, retry: {} },
  // No call names the person; reading a board checks the token on the workspace.
  identify: { request: { path: '/boards', query: { limit: '1' } } },
  // `grant_revoked` after a disconnect; `missing_grant`: "Send the user through the Air OAuth consent flow".
  errors: { detail: ['extra.reason', 'type'], revoked: ['grant_revoked', 'missing_grant'] },
  paging: { cursor: { kind: 'cursor', next: 'pagination.cursor', more: 'pagination.hasMore', send: { query: 'cursor' } } },
  operations: {
    'boards.list': { docs: `${ref}/get_v1-boards`, path: '/boards', paging: 'cursor', records: 'data', params: page,
      result: { data: [{ id: 'string', 'title?': 'string', 'description?': 'string', 'parentBoardId?': 'string',
        'createdAt?': 'string', 'updatedAt?': 'string' }] } },
    'assets.list': { docs: `${ref}/get_v1-assets`, path: '/assets', paging: 'cursor', records: 'data', params: page,
      result: { data: [asset] } },
    'assets.get': { docs: `${ref}/get_v1-assets-assetid`, path: '/assets/{assetId}',
      params: { assetId: { in: 'path', type: 'string', required: true } }, result: asset },
  },
});
