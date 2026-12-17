import { defineProvider } from '../catalogue-helpers.js';
const hosts = ['storage.bunnycdn.com', 'uk.storage.bunnycdn.com', 'ny.storage.bunnycdn.com', 'la.storage.bunnycdn.com', 'sg.storage.bunnycdn.com', 'se.storage.bunnycdn.com', 'br.storage.bunnycdn.com', 'jh.storage.bunnycdn.com', 'syd.storage.bunnycdn.com'] as const;
const ref = 'https://bunny.net/docs/api-reference/storage';
const file = { Guid: 'string', 'ObjectName?': 'string', 'Path?': 'string', 'Length?': 'integer', 'IsDirectory?': 'boolean', 'LastChanged?': 'string', 'DateCreated?': 'string' } as const;
export const bunnystorage = defineProvider({
  id: 'bunnystorage', name: 'Bunny Storage', docs: 'https://bunny.net/docs/storage/http', categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: hosts, default: 'storage.bunnycdn.com', help: 'The endpoint of the zone\'s primary region, shown on its Access page: Frankfurt is storage.bunnycdn.com.' }, { name: 'storageZoneName', title: 'Storage zone name' }, { name: 'password', title: 'Storage zone read-only password', secret: true, help: 'The storage zone\'s read-only password, in its FTP & API Access tab: it lists and downloads every file of the zone. The main password also uploads and deletes.' }],
  auth: [{ kind: 'key', send: { header: 'accesskey', value: '{password}' } }],
  http: { baseUrl: 'https://{region}/{storageZoneName}', host: hosts, retry: {} },
  identify: { request: { path: '/' } },
  operations: {
    'files.list': { docs: `${ref}/browse-files/list-files`, path: '/{path}/', params: { path: { in: 'path', type: 'string', required: true, segments: true, description: 'A folder in the zone, its parts split by `/` (the root is `files.listRoot`).' } }, result: [file] },
    'files.listRoot': { docs: `${ref}/browse-files/list-files`, path: '/', result: [file] },
    'files.download': { docs: `${ref}/manage-files/download-file`, path: '/{path}', params: { path: { in: 'path', type: 'string', required: true, segments: true, description: "The file's path in the zone, its folders split by `/`." } }, result: 'bytes' },
  },
});
