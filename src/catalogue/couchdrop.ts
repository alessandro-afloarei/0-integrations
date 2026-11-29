import { defineProvider } from '../catalogue.js';

/** Couchdrop with an API token, which acts as the user it was made for, with that user's permissions
 * (https://docs.couchdrop.io/administration/api-tokens). Files are read on the file host. Identify's answer also holds
 * `api_token`, the token itself, which is left out. A 429 asks for a backoff. The terms keep use to "your own internal
 * business purposes": https://www.couchdrop.io/legal/terms-of-service-policy */
const ref = 'https://developers.couchdrop.io/filesystem-operations/';
const item = { filename: 'string', 'modtime?': 'integer', 'is_dir?': 'boolean' } as const;

export const couchdrop = defineProvider({
  id: 'couchdrop', name: 'Couchdrop', docs: 'https://developers.couchdrop.io/domains-and-accounts/master',
  categories: ['storage'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'A token from the API Tokens page, made for a Couchdrop user with read-only permission on only the folder the app needs. A token has its user\'s permissions: a wider user\'s can also change files or reach other folders, and an administrator\'s can manage the whole account.' }],
  auth: [{ kind: 'key', send: { header: 'token' } }],
  // https://developers.couchdrop.io/available-endpoints and https://developers.couchdrop.io/errors-and-response-codes
  http: { baseUrl: 'https://api.couchdrop.io', bases: { fileio: 'https://fileio.couchdrop.io' }, retry: {} },
  // Only a check that the token works, by a file listing: the account call manages the service, which "Additional users
  // cannot manage" (https://developers.couchdrop.io/administration/managing-users), so it can refuse the read-only
  // user's token the help asks for, while such users "are able to upload/download and view files".
  identify: { request: { base: 'fileio', method: 'POST', path: '/file/ls', json: true } },
  operations: {
    'items.list': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/ls',
      params: { path: { in: 'body', type: 'string', description: 'The folder path.' } }, result: { ls: [item] } },
    'items.get': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/lstat',
      params: { path: { in: 'body', type: 'string', description: "The file's or folder's path." } }, result: { lstat: item } },
    // A folder's own properties can "Send webhook when files are downloaded", or an email:
    // https://developers.couchdrop.io/administration/managing-folders
    'items.download': { docs: `${ref}downloading-a-file`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/download',
      params: { path: { in: 'body', type: 'string', description: "The file's full path." } }, result: 'bytes' },
  },
});
