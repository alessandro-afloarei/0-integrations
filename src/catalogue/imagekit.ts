import { defineProvider } from '../catalogue-helpers.js';
const dam = 'https://imagekit.io/docs/api-reference/digital-asset-management-dam';
const fileId = { fileId: { in: 'path', type: 'string', required: true, description: 'From the file list.' } } as const;
const details = { 'name?': 'string', 'filePath?': 'string', 'mime?': 'string', 'size?': 'number', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const file = { fileId: 'string', 'type?': 'string', ...details } as const;
export const imagekit = defineProvider({
  id: 'imagekit', name: 'ImageKit', docs: 'https://imagekit.io/docs/api-overview', categories: ['storage'],
  fields: [{ name: 'privateKey', title: 'Private API key', secret: true, help: 'A restricted key (it starts with private_) made in the dashboard\'s Developer options, with media access Read and write: the narrowest that creates folders (it can also upload, delete, move and copy files). Only if the app reads the usage figures, also give it account management Read only, which also lets the key see your origins, URL endpoints and webhooks.' }],
  auth: [{ kind: 'key', send: { basic: ['{privateKey}', ''] } }],
  http: { baseUrl: 'https://api.imagekit.io/v1', retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 'ms' } } },
  errors: { detail: 'reason' },
  identify: { request: { path: '/files', query: { limit: '1' } } },
  paging: { skip: { kind: 'offset', send: { query: 'skip' } } },
  operations: {
    'files.list': { docs: `${dam}/list-and-search-assets`, path: '/files', paging: 'skip', params: { path: { in: 'query', type: 'string', description: 'A folder path, such as `/sales-banner/`: only that folder.' }, searchQuery: { in: 'query', type: 'string', description: 'A Lucene-like query on named fields, such as `createdAt > "7d"`.' }, fileType: { in: 'query', type: 'string', enum: ['all', 'image', 'non-image'] }, sort: { in: 'query', type: 'string', enum: ['ASC_NAME', 'DESC_NAME', 'ASC_CREATED', 'DESC_CREATED', 'ASC_UPDATED', 'DESC_UPDATED', 'ASC_HEIGHT', 'DESC_HEIGHT', 'ASC_WIDTH', 'DESC_WIDTH', 'ASC_SIZE', 'DESC_SIZE', 'ASC_RELEVANCE', 'DESC_RELEVANCE'] }, limit: { in: 'query', type: 'integer', description: '1 to 1000, 1000 by default.' } }, result: [file] },
    'files.get': { docs: `${dam}/managing-assets/get-file-details`, path: '/files/{fileId}/details', params: fileId, result: file },
    'versions.list': { docs: `${dam}/managing-assets/list-file-versions`, path: '/files/{fileId}/versions', params: fileId, result: [{ fileId: 'string', ...details, 'versionInfo?': { 'id?': 'string', 'name?': 'string' } }] },
    'usage.get': { docs: 'https://imagekit.io/docs/api-reference/account-management-api/get-usage', path: '/accounts/usage', params: { startDate: { in: 'query', type: 'string', required: true, description: '`YYYY-MM-DD`, before `endDate`, less than 90 days apart.' }, endDate: { in: 'query', type: 'string', required: true, description: '`YYYY-MM-DD`, excluded.' } }, result: { 'bandwidthBytes?': 'integer', 'mediaLibraryStorageBytes?': 'integer', 'videoProcessingUnitsCount?': 'integer', 'extensionUnitsCount?': 'integer', 'originalCacheStorageBytes?': 'integer' } },
    'folders.create': { docs: `${dam}/managing-folders/create-folder`, method: 'POST', kind: 'write', path: '/folder', params: { folderName: { in: 'body', type: 'string', required: true, description: 'Any character but a letter or a digit becomes `_`.' }, parentFolderPath: { in: 'body', type: 'string', required: true, description: '`/` for the root, else a path such as `containing/folder/`.' } }, result: {} },
  },
});
