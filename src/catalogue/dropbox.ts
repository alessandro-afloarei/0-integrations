import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints';
export const dropbox = defineProvider({
  id: 'dropbox', name: 'Dropbox', docs: 'https://docs.dropboxapi.com/dropbox-api/docs/get-started/authorization', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.dropbox.com/oauth2/authorize', tokenUrl: 'https://api.dropboxapi.com/oauth2/token', authorizeParams: { response_type: 'code', token_access_type: 'offline' }, help: "Depending on how the app was registered, it reaches only its own folder in your Dropbox's Apps folder, or everything in your Dropbox. There it can read your files and their contents, and add, overwrite, delete, move and copy files and folders; sharing needs permissions it does not ask for." }],
  scopes: { default: ['account_info.read', 'files.metadata.read', 'files.content.read', 'files.content.write'] },
  revoke: { request: { method: 'POST', path: '/auth/token/revoke' } },
  http: { baseUrl: 'https://api.dropboxapi.com/2', bases: { content: 'https://content.dropboxapi.com/2' }, retry: {} },
  errors: { detail: 'error..tag' },
  identify: { request: { method: 'POST', path: '/users/get_current_account' }, id: 'account_id', name: ['name.display_name', 'email'] },
  paging: { revisions: { kind: 'last', next: 'rev', send: { body: 'before_rev' }, list: 'entries', more: 'has_more' } },
  webhook: { kind: 'hmac', header: 'x-dropbox-signature', challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } },
  operations: {
    'files.get': { docs: `${ref}/files/get-metadata`, method: 'POST', kind: 'read', path: '/files/get_metadata', params: { path: { in: 'body', type: 'string', required: true, description: 'The path (`/a/b.txt`) or the id (`id:…`) of a file or folder.' } }, result: { '.tag': 'string', name: 'string', id: 'string', 'path_display?': 'string', 'size?': 'integer', 'rev?': 'string', 'server_modified?': 'string', 'content_hash?': 'string' } },
    'revisions.list': { docs: `${ref}/files/list-revisions`, method: 'POST', kind: 'read', path: '/files/list_revisions', paging: 'revisions', records: 'entries', params: { path: { in: 'body', type: 'string', required: true, description: 'The path of the file.' }, limit: { in: 'body', type: 'integer', description: '10 by default.' } }, result: { entries: [{ id: 'string', name: 'string', rev: 'string', size: 'integer', client_modified: 'string', server_modified: 'string', 'path_display?': 'string', 'content_hash?': 'string' }], has_more: 'boolean', is_deleted: 'boolean' } },
    'usage.get': { docs: `${ref}/users/get-space-usage`, method: 'POST', kind: 'read', path: '/users/get_space_usage', result: { used: 'integer', allocation: { '.tag': 'string', 'allocated?': 'integer' } } },
    'folders.create': { docs: `${ref}/files/create-folder-v-2`, method: 'POST', kind: 'write', path: '/files/create_folder_v2', params: { path: { in: 'body', type: 'string', required: true, description: 'The new folder\'s path, starting with `/`.' }, autorename: { in: 'body', type: false, required: true, description: 'A path in use is refused, never renamed.' } }, result: { metadata: { id: 'string', name: 'string', 'path_display?': 'string', 'path_lower?': 'string' } } },
    'files.download': { docs: `${ref}/files/download`, method: 'POST', kind: 'read', base: 'content', path: '/files/download', params: { 'dropbox-api-arg': { in: 'header', type: 'string', required: true, description: 'The arguments as JSON, `{"path":"/a/b.txt"}` (or an `id:…`); any character past ASCII written as a \\uXXXX escape.' } }, result: 'bytes' },
  },
});
