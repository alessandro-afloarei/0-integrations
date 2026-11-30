import { defineProvider } from '../catalogue.js';

/** ImageKit: a private API key as HTTP Basic's username, with an empty password, for a server only. Files answer `url`
 * and `thumbnail` (links to the content), tags and metadata: none is declared. No upload: a private file "can only be
 * accessed using a valid signed URL or using a valid named transformation", and a named one carries no signature:
 * https://imagekit.io/docs/media-delivery-basic-security#private-files */
const dam = 'https://imagekit.io/docs/api-reference/digital-asset-management-dam';
const fileId = { fileId: { in: 'path', type: 'string', required: true, description: 'From the file list.' } } as const;
const details = { 'name?': 'string', 'filePath?': 'string', 'mime?': 'string', 'size?': 'number', 'createdAt?': 'string',
  'updatedAt?': 'string' } as const;
const file = { fileId: 'string', 'type?': 'string', ...details } as const;

export const imagekit = defineProvider({
  id: 'imagekit', name: 'ImageKit', docs: 'https://imagekit.io/docs/api-overview',
  categories: ['storage'],
  // Identify checks the key on the file list. Media Read and write is the narrowest that creates folders. The page's
  // table lists usage under media Read and its text under account management, so the second permission is asked
  // only for the usage read. A standard key reaches every API but account management:
  // https://imagekit.io/docs/api-keys
  fields: [{ name: 'privateKey', title: 'Private API key', secret: true,
    help: 'A restricted key (it starts with private_) made in the dashboard\'s Developer options, with media access Read and write: the narrowest that creates folders (it can also upload, delete, move and copy files). Only if the app reads the usage figures, also give it account management Read only, which also lets the key see your origins, URL endpoints and webhooks.' }],
  auth: [{ kind: 'key', send: { basic: ['{privateKey}', ''] } }],
  // A 429 asks for a pause of `X-RateLimit-Reset` milliseconds before the next request.
  http: { baseUrl: 'https://api.imagekit.io/v1',
    retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 'ms' } } },
  errors: { detail: 'reason' },
  identify: { request: { path: '/files', query: { limit: '1' } } },
  paging: { skip: { kind: 'offset', send: { query: 'skip' } } },
  operations: {
    // Files only, the list's default type; with `searchQuery` set, its own filters decide.
    'files.list': { docs: `${dam}/list-and-search-assets`, path: '/files', paging: 'skip',
      params: { path: { in: 'query', type: 'string', description: 'A folder path, such as `/sales-banner/`: only that folder.' },
        searchQuery: { in: 'query', type: 'string', description: 'A Lucene-like query on named fields, such as `createdAt > "7d"`.' },
        fileType: { in: 'query', type: 'string', enum: ['all', 'image', 'non-image'] },
        sort: { in: 'query', type: 'string', enum: ['ASC_NAME', 'DESC_NAME', 'ASC_CREATED', 'DESC_CREATED', 'ASC_UPDATED',
          'DESC_UPDATED', 'ASC_HEIGHT', 'DESC_HEIGHT', 'ASC_WIDTH', 'DESC_WIDTH', 'ASC_SIZE', 'DESC_SIZE', 'ASC_RELEVANCE', 'DESC_RELEVANCE'] },
        limit: { in: 'query', type: 'integer', description: '1 to 1000, 1000 by default.' } },
      result: [file] },
    'files.get': { docs: `${dam}/managing-assets/get-file-details`, path: '/files/{fileId}/details', params: fileId, result: file },
    // A version's `type` is left out.
    'versions.list': { docs: `${dam}/managing-assets/list-file-versions`, path: '/files/{fileId}/versions', params: fileId,
      result: [{ fileId: 'string', ...details, 'versionInfo?': { 'id?': 'string', 'name?': 'string' } }] },
    // On a restricted key it may need account management Read only: the key page lists usage under both areas.
    'usage.get': { docs: 'https://imagekit.io/docs/api-reference/account-management-api/get-usage', path: '/accounts/usage',
      params: { startDate: { in: 'query', type: 'string', required: true, description: '`YYYY-MM-DD`, before `endDate`, less than 90 days apart.' },
        endDate: { in: 'query', type: 'string', required: true, description: '`YYYY-MM-DD`, excluded.' } },
      result: { 'bandwidthBytes?': 'integer', 'mediaLibraryStorageBytes?': 'integer', 'videoProcessingUnitsCount?': 'integer',
        'extensionUnitsCount?': 'integer', 'originalCacheStorageBytes?': 'integer' } },
    // Adds a folder, and any missing folder on its parent path. No page says what a folder name already in use answers.
    'folders.create': { docs: `${dam}/managing-folders/create-folder`, method: 'POST', kind: 'write', path: '/folder',
      params: { folderName: { in: 'body', type: 'string', required: true, description: 'Any character but a letter or a digit becomes `_`.' },
        parentFolderPath: { in: 'body', type: 'string', required: true, description: '`/` for the root, else a path such as `containing/folder/`.' } },
      result: {} },
  },
});
