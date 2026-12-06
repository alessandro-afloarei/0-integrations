import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://cloud.google.com/storage/docs/json_api/v1';
const object = { id: 'string', 'name?': 'string', 'bucket?': 'string', 'generation?': 'string', 'size?': 'string', 'contentType?': 'string', 'md5Hash?': 'string', 'updated?': 'string' } as const;
const bucket = { bucket: pathStr } as const;
const named = { ...bucket, object: { in: 'path', type: 'string', required: true, description: "The object's name, sent as one encoded path segment (a `/` as `%2F`)." } } as const;
export const googlecloudstorage = defineProvider({
  id: 'googlecloudstorage', name: 'Google Cloud Storage', docs: 'https://cloud.google.com/storage/docs/oauth-scopes', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token', authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' }, help: 'It can read every object, its data included, in every Cloud Storage bucket you can reach, and list buckets; it can also add objects there, replace them and delete them. It cannot change who may see an object or a bucket.' }],
  scopes: { default: ['openid', 'email', 'https://www.googleapis.com/auth/devstorage.read_write'] },
  http: { baseUrl: 'https://storage.googleapis.com/storage/v1', bases: { userinfo: 'https://openidconnect.googleapis.com/v1', upload: 'https://storage.googleapis.com/upload/storage/v1' }, retry: {} },
  errors: { detail: 'error.errors.0.reason' },
  identify: { request: { base: 'userinfo', path: '/userinfo' }, id: 'sub', name: 'email' },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'buckets.list': { docs: `${ref}/buckets/list`, path: '/b', paging: 'pageToken', records: 'items', params: { project: { in: 'query', type: 'string', required: true, description: 'The id of the project whose buckets are listed.' }, prefix: { in: 'query', type: 'string', description: 'Only buckets whose names begin with this prefix.' }, maxResults: { in: 'query', type: 'integer', description: 'At most this many buckets a page.' } }, result: { 'items?': [{ id: 'string', 'name?': 'string', 'location?': 'string', 'storageClass?': 'string', 'timeCreated?': 'string', 'updated?': 'string' }], 'nextPageToken?': 'string' } },
    'objects.list': { docs: `${ref}/objects/list`, path: '/b/{bucket}/o', paging: 'pageToken', records: 'items', params: { ...bucket, prefix: { in: 'query', type: 'string', description: 'Only objects whose names begin with this prefix.' }, maxResults: { in: 'query', type: 'integer', description: 'At most this many entries a page.' } }, result: { 'items?': [object], 'nextPageToken?': 'string' } },
    'objects.get': { docs: `${ref}/objects/get`, path: '/b/{bucket}/o/{object}', params: named, result: object },
    'objects.download': { docs: `${ref}/objects/get`, path: '/b/{bucket}/o/{object}', params: { ...named, alt: { in: 'query', type: 'media', required: true, description: "The object's data, not its metadata." } }, result: 'bytes' },
    'objects.create': { docs: `${ref}/objects/insert`, base: 'upload', method: 'POST', kind: 'write', path: '/b/{bucket}/o', params: { bucket: { ...bucket.bucket, description: 'The bucket the object goes in. The object is as public as this bucket: a new bucket is private, and in a bucket its owner has made public anyone can read it at once.' }, name: { in: 'query', type: 'string', required: true, description: "The new object's name." }, uploadType: { in: 'query', type: 'media', required: true }, ifGenerationMatch: { in: 'query', type: '0', required: true }, file: { in: 'body', type: 'bytes', required: true } }, result: object },
  },
});
