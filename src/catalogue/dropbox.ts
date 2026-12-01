import { defineProvider } from '../catalogue.js';

/** Dropbox on a person's own grant; once an app links 50 people it has two weeks to pass Dropbox's production review.
 * App folder access, chosen when the app is registered, is the narrowest reach the help names. No team header is sent
 * (`Dropbox-API-Select-User`, `-Admin`). `preview_url`, `sharing_info`, `profile_photo_url`, `referral_link`: out. */
const ref = 'https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints';

export const dropbox = defineProvider({
  id: 'dropbox', name: 'Dropbox', docs: 'https://docs.dropboxapi.com/dropbox-api/docs/get-started/authorization',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.dropbox.com/oauth2/authorize', tokenUrl: 'https://api.dropboxapi.com/oauth2/token',
    authorizeParams: { response_type: 'code', token_access_type: 'offline' },
    help: "Depending on how the app was registered, it reaches only its own folder in your Dropbox's Apps folder, or everything in your Dropbox. There it can read your files and their contents, and add, overwrite, delete, move and copy files and folders; sharing needs permissions it does not ask for." }],
  scopes: { default: ['account_info.read', 'files.metadata.read', 'files.content.read', 'files.content.write'] },
  // Disables the access token and its refresh token, and every other access token of that refresh token.
  revoke: { request: { method: 'POST', path: '/auth/token/revoke' } },
  // File contents are on their own host:
  // https://docs.dropboxapi.com/dropbox-api/docs/technical-reference/request-response-formats
  // "Rate limited responses always include a `Retry-After` header":
  // https://docs.dropboxapi.com/dropbox-api/docs/performance
  http: { baseUrl: 'https://api.dropboxapi.com/2', bases: { content: 'https://content.dropboxapi.com/2' }, retry: {} },
  // An error is a union whose member is `.tag`; `error_summary` ends in a random run of dots:
  // https://docs.dropboxapi.com/dropbox-api/docs/error-handling
  errors: { detail: 'error..tag' },
  identify: { request: { method: 'POST', path: '/users/get_current_account' }, id: 'account_id', name: ['name.display_name', 'email'] },
  // Older revisions are asked with the last one's `rev`: "Call list_revisions again with before_rev".
  paging: { revisions: { kind: 'last', next: 'rev', send: { body: 'before_rev' }, list: 'entries', more: 'has_more' } },
  // The endpoint check is a GET with `?challenge=`, answered with the value alone; a notification names only the
  // accounts that changed, and holds no event id: https://docs.dropboxapi.com/dropbox-api/docs/webhooks
  webhook: { kind: 'hmac', header: 'x-dropbox-signature', challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } },
  operations: {
    // The root folder has no metadata, and a deleted item answers not found.
    'files.get': { docs: `${ref}/files/get-metadata`, method: 'POST', kind: 'read', path: '/files/get_metadata',
      params: { path: { in: 'body', type: 'string', required: true, description: 'The path (`/a/b.txt`) or the id (`id:…`) of a file or folder.' } },
      result: { '.tag': 'string', name: 'string', id: 'string', 'path_display?': 'string', 'size?': 'integer', 'rev?': 'string',
        'server_modified?': 'string', 'content_hash?': 'string' } },
    'revisions.list': { docs: `${ref}/files/list-revisions`, method: 'POST', kind: 'read', path: '/files/list_revisions',
      paging: 'revisions', records: 'entries',
      params: { path: { in: 'body', type: 'string', required: true, description: 'The path of the file.' },
        limit: { in: 'body', type: 'integer', description: '10 by default.' } },
      result: { entries: [{ id: 'string', name: 'string', rev: 'string', size: 'integer', client_modified: 'string',
        server_modified: 'string', 'path_display?': 'string', 'content_hash?': 'string' }], has_more: 'boolean', is_deleted: 'boolean' } },
    'usage.get': { docs: `${ref}/users/get-space-usage`, method: 'POST', kind: 'read', path: '/users/get_space_usage',
      result: { used: 'integer', allocation: { '.tag': 'string', 'allocated?': 'integer' } } },
    // Adds a new folder: with `autorename` false a path in use is a conflict, "Couldn't write to the target path
    // because there was something in the way."
    'folders.create': { docs: `${ref}/files/create-folder-v-2`, method: 'POST', kind: 'write', path: '/files/create_folder_v2',
      params: { path: { in: 'body', type: 'string', required: true, description: 'The new folder\'s path, starting with `/`.' },
        autorename: { in: 'body', type: false, required: true, description: 'A path in use is refused, never renamed.' } },
      result: { metadata: { id: 'string', name: 'string', 'path_display?': 'string', 'path_lower?': 'string' } } },
    'files.download': { docs: `${ref}/files/download`, method: 'POST', kind: 'read', base: 'content', path: '/files/download',
      params: { 'dropbox-api-arg': { in: 'header', type: 'string', required: true,
        description: 'The arguments as JSON, `{"path":"/a/b.txt"}` (or an `id:…`); any character past ASCII written as a \\uXXXX escape.' } },
      result: 'bytes' },
  },
});
