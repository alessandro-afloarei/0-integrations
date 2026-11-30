import { defineProvider } from '../catalogue.js';

/** Google Drive on `drive.file` alone; this entry never shares, publishes, moves, renames, overwrites or deletes.
 * `drive.readonly` and `drive.metadata.readonly` reach the whole Drive and are restricted. Links (`webContentLink`,
 * `webViewLink`, `thumbnailLink`, `iconLink`, `exportLinks`, `publishedLink`), `permissions`, `resourceKey`, people:
 * left out. */
const ref = 'https://developers.google.com/workspace/drive/api/reference/rest/v3';
const fileId = { fileId: { in: 'path', type: 'string', required: true, description: "The file's id, as a file's `id` answers it." } } as const;
/** Each call names the keys it reads: without `fields` Drive picks its own. No call sends `supportsAllDrives`, so a
 * shared drive's files stay out of reach. */
const file = { id: 'string', 'name?': 'string', 'mimeType?': 'string', 'size?': 'string', 'createdTime?': 'string',
  'modifiedTime?': 'string', 'md5Checksum?': 'string', 'parents?': ['string'] } as const;

export const googledrive = defineProvider({
  id: 'googledrive', name: 'Google Drive',
  docs: 'https://developers.google.com/workspace/drive/api/guides/api-specific-auth',
  categories: ['storage'],
  // Google's sign-in, as the `google` entry declares it. No revoke: "Revocation removes all OAuth 2.0 scopes previously
  // granted to a project", other connections' too: https://developers.google.com/identity/protocols/oauth2/web-server
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' },
    help: 'It reaches only the Drive files this app creates and the ones you open or pick with it, and on those it could also share, publish, move, rename, overwrite or delete.' }],
  scopes: { default: ['https://www.googleapis.com/auth/drive.file'], requireGranted: true },
  // A 429, and a 403 `rateLimitExceeded` or `userRateLimitExceeded`, asks exponential backoff; quotas count per minute:
  // https://developers.google.com/workspace/drive/api/guides/limits
  http: { baseUrl: 'https://www.googleapis.com/drive/v3', bases: { upload: 'https://www.googleapis.com/upload/drive/v3' }, retry: {},
    rateLimit: { defaultWaitMs: 60_000, when: [{ status: 429 }, { status: 403, detail: 'rateLimitExceeded' },
      { status: 403, detail: 'userRateLimitExceeded' }] } },
  // https://developers.google.com/workspace/drive/api/guides/handle-errors
  errors: { detail: 'error.errors.0.reason' },
  identify: { request: { path: '/about', query: { fields: 'user(permissionId,emailAddress,displayName)' } }, id: 'user.permissionId',
    name: ['user.emailAddress', 'user.displayName'] },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'files.get': { docs: `${ref}/files/get`, path: '/files/{fileId}',
      params: { ...fileId, fields: { in: 'query', type: 'id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents', required: true } },
      result: file },
    // `exportLinks`, `publishedLink` and the last editor are left out.
    'revisions.list': { docs: `${ref}/revisions/list`, path: '/files/{fileId}/revisions', paging: 'pageToken', records: 'revisions',
      params: { ...fileId, pageSize: { in: 'query', type: 'integer', description: '200 by default, at most 1000.' },
        fields: { in: 'query', type: 'nextPageToken,revisions(id,mimeType,modifiedTime,size,md5Checksum,originalFilename)', required: true } },
      result: { revisions: [{ id: 'string', 'mimeType?': 'string', 'modifiedTime?': 'string', 'size?': 'string', 'md5Checksum?': 'string',
        'originalFilename?': 'string' }] } },
    'quota.get': { docs: `${ref}/about/get`, path: '/about', params: { fields: { in: 'query', type: 'storageQuota', required: true } },
      result: { 'storageQuota?': { 'limit?': 'string', 'usageInDrive?': 'string', 'usageInDriveTrash?': 'string', 'usage?': 'string' } } },
    // Adds a folder in My Drive, never in a shared folder: a name already used there adds another, since a name "isn't
    // necessarily unique within a folder" (https://developers.google.com/workspace/drive/api/reference/rest/v3/files).
    // A domain's rule that shows every new file to the domain is not applied.
    'folders.create': { docs: 'https://developers.google.com/workspace/drive/api/guides/folder', method: 'POST', kind: 'write', path: '/files',
      params: { ignoreDefaultVisibility: { in: 'query', type: 'true', required: true }, fields: { in: 'query', type: 'id,name,mimeType', required: true },
        name: { in: 'body', type: 'string', required: true }, mimeType: { in: 'body', type: 'application/vnd.google-apps.folder', required: true } },
      result: { id: 'string', 'name?': 'string', 'mimeType?': 'string' } },
    // The simple upload, of a small file (5 MB or less): a create, so a new file each time ("To update an existing file,
    // use PATCH"), in My Drive, named by the answer's `id`. A domain's rule that shows every new file to the domain is
    // not applied.
    'files.create': { docs: 'https://developers.google.com/workspace/drive/api/guides/manage-uploads', base: 'upload', method: 'POST', kind: 'write',
      path: '/files', params: { uploadType: { in: 'query', type: 'media', required: true }, ignoreDefaultVisibility: { in: 'query', type: 'true', required: true },
        fields: { in: 'query', type: 'id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents', required: true },
        file: { in: 'body', type: 'bytes', required: true } },
      result: file },
    // A file stored in Drive; a Google Docs, Sheets or Slides file is exported instead, and is not declared. A file
    // marked abusive stays undownloaded: `acknowledgeAbuse` is never sent.
    'files.download': { docs: 'https://developers.google.com/workspace/drive/api/guides/manage-downloads', path: '/files/{fileId}',
      params: { ...fileId, alt: { in: 'query', type: 'media', required: true } }, result: 'bytes' },
  },
});
