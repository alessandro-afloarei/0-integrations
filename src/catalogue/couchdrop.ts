import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://developers.couchdrop.io/filesystem-operations/';
const item = { filename: 'string', 'modtime?': 'integer', 'is_dir?': 'boolean' } as const;
export const couchdrop = defineProvider({
  id: 'couchdrop', name: 'Couchdrop', docs: 'https://developers.couchdrop.io/domains-and-accounts/master', categories: ['storage'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'A token from the API Tokens page, made for a Couchdrop user with read-only permission on only the folder the app needs. A token has its user\'s permissions: a wider user\'s can also change files or reach other folders, and an administrator\'s can manage the whole account.' }],
  auth: [{ kind: 'key', send: { header: 'token' } }],
  http: { baseUrl: 'https://api.couchdrop.io', bases: { fileio: 'https://fileio.couchdrop.io' }, retry: {} },
  identify: { request: { base: 'fileio', method: 'POST', path: '/file/ls', json: true } },
  operations: {
    'items.list': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/ls', params: { path: { in: 'body', type: 'string', description: 'The folder path.' } }, result: { ls: [item] } },
    'items.get': { docs: `${ref}managing-files`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/lstat', params: { path: { in: 'body', type: 'string', description: "The file's or folder's path." } }, result: { lstat: item } },
    'items.download': { docs: `${ref}downloading-a-file`, method: 'POST', kind: 'read', base: 'fileio', path: '/file/download', params: { path: { in: 'body', type: 'string', description: "The file's full path." } }, result: 'bytes' },
  },
});
