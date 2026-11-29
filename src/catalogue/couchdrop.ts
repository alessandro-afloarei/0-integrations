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
    help: 'A token from the API Tokens page, made for the Couchdrop user whose files the app needs: it has that user\'s permissions.' }],
  auth: [{ kind: 'key', send: { header: 'token' } }],
  // https://developers.couchdrop.io/available-endpoints and https://developers.couchdrop.io/errors-and-response-codes
  http: { baseUrl: 'https://api.couchdrop.io', bases: { fileio: 'https://fileio.couchdrop.io' }, retry: {} },
  identify: { request: { path: '/manage/account' }, id: 'account.username' },
  operations: {
    'items.list': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/ls',
      params: { path: { in: 'body', type: 'string', description: 'The folder path.' } }, result: { ls: [item] } },
    'items.get': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/lstat',
      params: { path: { in: 'body', type: 'string', description: "The file's or folder's path." } }, result: { lstat: item } },
    'items.download': { docs: `${ref}downloading-a-file`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/download',
      params: { path: { in: 'body', type: 'string', description: "The file's full path." } }, result: 'bytes' },
  },
});
