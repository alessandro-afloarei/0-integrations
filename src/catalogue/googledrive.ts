import { defineProvider } from '../catalogue.js';
import { bodyReq } from '../catalogue-helpers.js';
const ref = 'https://developers.google.com/workspace/drive/api/reference/rest/v3';
const fileId = { fileId: { in: 'path', type: 'string', required: true, description: "The file's id, as a file's `id` answers it." } } as const;
const file = { id: 'string', 'name?': 'string', 'mimeType?': 'string', 'size?': 'string', 'createdTime?': 'string', 'modifiedTime?': 'string', 'md5Checksum?': 'string', 'parents?': ['string'] } as const;
export const googledrive = defineProvider({
  id: 'googledrive', name: 'Google Drive', docs: 'https://developers.google.com/workspace/drive/api/guides/api-specific-auth', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token', authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' }, help: 'It reaches only the Drive files this app creates and the ones you open or pick with it, and on those it could also share, publish, move, rename, overwrite or delete.' }],
  scopes: { default: ['https://www.googleapis.com/auth/drive.file'], requireGranted: true },
  http: { baseUrl: 'https://www.googleapis.com/drive/v3', bases: { upload: 'https://www.googleapis.com/upload/drive/v3' }, retry: {}, rateLimit: { defaultWaitMs: 60000, when: [{ status: 429 }, { status: 403, detail: 'rateLimitExceeded' }, { status: 403, detail: 'userRateLimitExceeded' }] } },
  errors: { detail: 'error.errors.0.reason' },
  identify: { request: { path: '/about', query: { fields: 'user(permissionId,emailAddress,displayName)' } }, id: 'user.permissionId', name: ['user.emailAddress', 'user.displayName'] },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'files.get': { docs: `${ref}/files/get`, path: '/files/{fileId}', params: { ...fileId, fields: { in: 'query', type: 'id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents', required: true } }, result: file },
    'revisions.list': { docs: `${ref}/revisions/list`, path: '/files/{fileId}/revisions', paging: 'pageToken', records: 'revisions', params: { ...fileId, pageSize: { in: 'query', type: 'integer', description: '200 by default, at most 1000.' }, fields: { in: 'query', type: 'nextPageToken,revisions(id,mimeType,modifiedTime,size,md5Checksum,originalFilename)', required: true } }, result: { revisions: [{ id: 'string', 'mimeType?': 'string', 'modifiedTime?': 'string', 'size?': 'string', 'md5Checksum?': 'string', 'originalFilename?': 'string' }] } },
    'quota.get': { docs: `${ref}/about/get`, path: '/about', params: { fields: { in: 'query', type: 'storageQuota', required: true } }, result: { 'storageQuota?': { 'limit?': 'string', 'usageInDrive?': 'string', 'usageInDriveTrash?': 'string', 'usage?': 'string' } } },
    'folders.create': { docs: 'https://developers.google.com/workspace/drive/api/guides/folder', method: 'POST', kind: 'write', path: '/files', params: { ignoreDefaultVisibility: { in: 'query', type: 'true', required: true }, fields: { in: 'query', type: 'id,name,mimeType', required: true }, name: bodyReq, mimeType: { in: 'body', type: 'application/vnd.google-apps.folder', required: true } }, result: { id: 'string', 'name?': 'string', 'mimeType?': 'string' } },
    'files.create': { docs: 'https://developers.google.com/workspace/drive/api/guides/manage-uploads', base: 'upload', method: 'POST', kind: 'write', path: '/files', params: { uploadType: { in: 'query', type: 'media', required: true }, ignoreDefaultVisibility: { in: 'query', type: 'true', required: true }, fields: { in: 'query', type: 'id,name,mimeType,size,createdTime,modifiedTime,md5Checksum,parents', required: true }, file: { in: 'body', type: 'bytes', required: true } }, result: file },
    'files.download': { docs: 'https://developers.google.com/workspace/drive/api/guides/manage-downloads', path: '/files/{fileId}', params: { ...fileId, alt: { in: 'query', type: 'media', required: true } }, result: 'bytes' },
  },
});
