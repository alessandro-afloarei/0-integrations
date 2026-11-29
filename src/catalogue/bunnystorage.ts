import { defineProvider } from '../catalogue.js';

/** The storage zone's primary region decides its host: https://bunny.net/docs/storage/http */
const hosts = ['storage.bunnycdn.com', 'uk.storage.bunnycdn.com', 'ny.storage.bunnycdn.com', 'la.storage.bunnycdn.com',
  'sg.storage.bunnycdn.com', 'se.storage.bunnycdn.com', 'br.storage.bunnycdn.com', 'jh.storage.bunnycdn.com',
  'syd.storage.bunnycdn.com'] as const;
const ref = 'https://bunny.net/docs/api-reference/storage';

/** Bunny Storage: a storage zone's password on the `AccessKey` header, on the zone's region host. It reaches that whole
 * zone: it also uploads and deletes. Identify checks it on the zone's root listing; a list reads one folder, unpaged.
 * A download hands over the file's bytes from the same host. */
export const bunnystorage = defineProvider({
  id: 'bunnystorage', name: 'Bunny Storage', docs: 'https://bunny.net/docs/storage/http',
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: hosts, default: 'storage.bunnycdn.com',
    help: 'The endpoint of the zone\'s primary region, shown on its Access page: Frankfurt is storage.bunnycdn.com.' },
  { name: 'storageZoneName', title: 'Storage zone name' },
  { name: 'password', title: 'Storage zone password', secret: true,
    help: 'The storage zone\'s password, in its Access tab (not the account\'s API key or a Stream key). It reaches every file of that zone, and can also upload and delete them.' }],
  auth: [{ kind: 'key', send: { header: 'accesskey', value: '{password}' } }],
  http: { baseUrl: 'https://{region}/{storageZoneName}', host: hosts },
  identify: { request: { path: '/' } },
  operations: {
    'files.list': { docs: `${ref}/browse-files/list-files`, path: '/{path}/',
      params: { path: { in: 'path', type: 'string', required: true, segments: true,
        description: 'A folder in the zone, its parts split by `/` (the root is the listing identify reads).' } },
      result: [{ Guid: 'string', 'ObjectName?': 'string', 'Path?': 'string', 'Length?': 'integer', 'IsDirectory?': 'boolean',
        'LastChanged?': 'string', 'DateCreated?': 'string' }] },
    'files.download': { docs: `${ref}/manage-files/download-file`, path: '/{path}',
      params: { path: { in: 'path', type: 'string', required: true, segments: true,
        description: "The file's path in the zone, its folders split by `/`." } }, result: 'bytes' },
  },
});
