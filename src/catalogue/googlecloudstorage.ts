import { defineProvider } from '../catalogue.js';

/** Google Cloud Storage's JSON API on a person's grant, on Google's sign-in server as `google` signs in, with no revoke:
 * Google's "removes all OAuth 2.0 scopes previously granted to a project". `devstorage.read_write` reads and changes every
 * object the person reaches, never an ACL or IAM policy; identify reads OpenID's userinfo. `mediaLink` and `selfLink` are
 * left out: https://developers.google.com/identity/openid-connect/openid-connect */
const ref = 'https://cloud.google.com/storage/docs/json_api/v1';
const object = { id: 'string', 'name?': 'string', 'bucket?': 'string', 'generation?': 'string', 'size?': 'string',
  'contentType?': 'string', 'md5Hash?': 'string', 'updated?': 'string' } as const;
const bucket = { bucket: { in: 'path', type: 'string', required: true } } as const;
const named = { ...bucket, object: { in: 'path', type: 'string', required: true,
  description: "The object's name, sent as one encoded path segment (a `/` as `%2F`)." } } as const;

export const googlecloudstorage = defineProvider({
  id: 'googlecloudstorage', name: 'Google Cloud Storage', docs: 'https://cloud.google.com/storage/docs/oauth-scopes',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' } }],
  scopes: { default: ['openid', 'email', 'https://www.googleapis.com/auth/devstorage.read_write'] },
  http: { baseUrl: 'https://storage.googleapis.com/storage/v1',
    bases: { upload: 'https://storage.googleapis.com/upload/storage/v1', userinfo: 'https://openidconnect.googleapis.com/v1' },
    retry: {} },
  errors: { detail: 'error.errors.0.reason' },
  // `sub` is "unique among all Google Accounts and never reused"; the address may change.
  identify: { request: { base: 'userinfo', path: '/userinfo' }, id: 'sub', name: 'email' },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'buckets.list': { docs: `${ref}/buckets/list`, path: '/b', paging: 'pageToken', records: 'items',
      params: { project: { in: 'query', type: 'string', required: true, description: 'The id of the project whose buckets are listed.' },
        prefix: { in: 'query', type: 'string', description: 'Only buckets whose names begin with this prefix.' },
        maxResults: { in: 'query', type: 'integer', description: 'At most this many buckets a page.' } },
      result: { items: [{ id: 'string', 'name?': 'string', 'location?': 'string', 'storageClass?': 'string', 'timeCreated?': 'string',
        'updated?': 'string' }] } },
    'objects.list': { docs: `${ref}/objects/list`, path: '/b/{bucket}/o', paging: 'pageToken', records: 'items',
      params: { ...bucket, prefix: { in: 'query', type: 'string', description: 'Only objects whose names begin with this prefix.' },
        delimiter: { in: 'query', type: 'string', description: 'With `/`, a directory-like listing: deeper names are left out.' },
        maxResults: { in: 'query', type: 'integer', description: 'At most this many entries a page.' } },
      result: { items: [object] } },
    'objects.get': { docs: `${ref}/objects/get`, path: '/b/{bucket}/o/{object}', params: named, result: object },
    'objects.download': { docs: `${ref}/objects/get`, path: '/b/{bucket}/o/{object}',
      params: { ...named, alt: { in: 'query', type: 'media', required: true, description: "The object's data, not its metadata." } },
      result: 'bytes' },
    // Adds a new object: `ifGenerationMatch=0` "makes the operation succeed only if there are no live versions of the
    // object", else 412 Precondition Failed (https://cloud.google.com/storage/docs/request-preconditions). It sends no
    // `predefinedAcl`, so the object takes its bucket's own access.
    'objects.create': { docs: `${ref}/objects/insert`, method: 'POST', kind: 'write', base: 'upload', path: '/b/{bucket}/o',
      params: { ...bucket, name: { in: 'query', type: 'string', required: true, description: "The new object's name." },
        uploadType: { in: 'query', type: 'media', required: true, description: "The object's data alone, with no metadata." },
        ifGenerationMatch: { in: 'query', type: '0', required: true, description: 'Refused when an object of that name exists.' },
        file: { in: 'body', type: 'bytes', required: true, description: "The file's bytes; its type is the Blob's, else application/octet-stream." } },
      result: object },
  },
});
