import { defineProvider } from '../catalogue.js';

/** ImageKit: a private API key as HTTP Basic's username, with an empty password, for a server only
 * (https://imagekit.io/docs/api-keys). A restricted key with media access Read and write is the narrowest that uploads,
 * and it also deletes, moves and copies files; a standard key reaches every API but account management. Identify checks
 * it on the file list. Files answer `url` and `thumbnail`, an upload `url` and `thumbnailUrl` (links to the content),
 * with tags and metadata: none is declared. */
const upload = 'https://imagekit.io/docs/api-reference/upload-file/upload-file';
const dam = 'https://imagekit.io/docs/api-reference/digital-asset-management-dam';
const fileId = { fileId: { in: 'path', type: 'string', required: true, description: 'From the file list or an upload.' } } as const;
const file = { fileId: 'string', 'type?': 'string', 'name?': 'string', 'filePath?': 'string', 'mime?': 'string',
  'size?': 'number', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;

export const imagekit = defineProvider({
  id: 'imagekit', name: 'ImageKit', docs: 'https://imagekit.io/docs/api-overview',
  categories: ['storage'],
  fields: [{ name: 'privateKey', title: 'Private API key', secret: true,
    help: 'A restricted key (it starts with private_) with media access Read and write, made in the dashboard\'s Developer options: the narrowest that uploads. It can also delete, move and copy files.' }],
  auth: [{ kind: 'key', send: { basic: ['{privateKey}', ''] } }],
  // A 429 asks for a pause of `X-RateLimit-Reset` milliseconds before the next request; the upload host has no limit.
  http: { baseUrl: 'https://api.imagekit.io/v1', bases: { upload: 'https://upload.imagekit.io/api/v1' },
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
    'versions.list': { docs: `${dam}/managing-assets/list-file-versions`, path: '/files/{fileId}/versions', params: fileId,
      result: [{ ...file, 'versionInfo?': { 'id?': 'string', 'name?': 'string' } }] },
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
    // Adds a new private file: an existing file of that name and folder is an error, since a unique suffix and an
    // overwrite are both turned off.
    'files.create': { docs: upload, method: 'POST', kind: 'write', base: 'upload', path: '/files/upload', multipart: true,
      params: { file: { in: 'form', type: 'bytes', required: true, description: "The file's bytes." },
        fileName: { in: 'form', type: 'string', required: true, description: 'Letters, digits, `.` and `-`; any other character becomes `_`.' },
        useUniqueFileName: { in: 'form', type: false, required: true, description: 'No suffix is added to the name.' },
        overwriteFile: { in: 'form', type: false, required: true, description: 'With no suffix, a file already at that name is an error, never replaced.' },
        isPrivateFile: { in: 'form', type: true, required: true, description: 'The file is reached only through a named transformation or a signed URL.' },
        folder: { in: 'form', type: 'string', description: 'The folder path, `/` by default; one that does not exist is created.' } },
      result: { fileId: 'string', 'name?': 'string', 'filePath?': 'string', 'size?': 'number', 'fileType?': 'string',
        'isPrivateFile?': 'boolean' } },
  },
});
