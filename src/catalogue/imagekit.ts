import { defineProvider } from '../catalogue.js';

/** ImageKit: a private API key as HTTP Basic's username, with an empty password, for a server only
 * (https://imagekit.io/docs/api-keys). A restricted key with media access Read and write is the narrowest that uploads,
 * and it also deletes, moves and copies files; a standard key reaches every API but account management. Identify checks
 * it on the file list. Uploads go to the upload host, as a multipart form of the file's bytes. An upload's `url`,
 * `thumbnailUrl`, tags, versions and metadata are left out. */
const upload = 'https://imagekit.io/docs/api-reference/upload-file/upload-file';

export const imagekit = defineProvider({
  id: 'imagekit', name: 'ImageKit', docs: 'https://imagekit.io/docs/api-overview',
  categories: ['storage'],
  fields: [{ name: 'privateKey', title: 'Private API key', secret: true,
    help: 'A restricted key (it starts with private_) with media access Read and write, made in the dashboard\'s Developer options: the narrowest that uploads. It can also delete, move and copy files.' }],
  auth: [{ kind: 'key', send: { basic: ['{privateKey}', ''] } }],
  http: { baseUrl: 'https://api.imagekit.io/v1', bases: { upload: 'https://upload.imagekit.io/api/v1' } },
  identify: { request: { path: '/files', query: { limit: '1' } } },
  operations: {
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
