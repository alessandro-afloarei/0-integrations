import { defineProvider } from '../catalogue.js';
import { pathStr, queryInt } from '../catalogue-helpers.js';
const ref = 'https://supabase.github.io/storage/';
const object = { bucketName: pathStr, path: { in: 'path', type: 'string', required: true, segments: true, description: "The object's path in the bucket, its folders split by `/`." } } as const;
export const supabasestorage = defineProvider({
  id: 'supabasestorage', name: 'Supabase Storage', docs: 'https://supabase.com/docs/guides/api/api-keys', categories: ['storage'],
  fields: [{ name: 'projectRef', title: 'Project ref', help: 'The first part of your project\'s URL: <project ref>.supabase.co.' }, { name: 'secretKey', title: 'Secret key', secret: true, help: 'A secret key (sb_secret_…) from Settings > API Keys. It bypasses Row Level Security and reaches every bucket of the project: keep it on your server.' }],
  auth: [{ kind: 'key', send: { header: 'apikey', value: '{secretKey}' } }],
  http: { baseUrl: 'https://{projectRef}.supabase.co/storage/v1', host: '*.supabase.co', retry: {} },
  identify: { request: { path: '/bucket/', query: { limit: '1' } } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' } }, cursor: { kind: 'cursor', next: 'nextCursor', more: 'hasNext', send: { body: 'cursor' } } },
  operations: {
    'buckets.list': { docs: ref, path: '/bucket/', paging: 'offset', params: { limit: queryInt }, result: [{ id: 'string', name: 'string', 'public?': 'boolean', 'type?': 'string', 'versioning_status?': 'string', 'file_size_limit?': 'integer', 'allowed_mime_types?': ['string'], 'created_at?': 'string', 'updated_at?': 'string' }] },
    'buckets.create': { docs: ref, method: 'POST', kind: 'write', path: '/bucket/', params: { name: { in: 'body', type: 'string', required: true, description: "The new bucket's name." }, public: { in: 'body', type: false, required: true, description: 'The bucket stays private: its files are reached only through access control.' } }, result: { name: 'string' } },
    'objects.list': { docs: ref, method: 'POST', kind: 'read', path: '/object/list-v2/{bucketName}', paging: 'cursor', records: 'objects', params: { bucketName: object.bucketName, prefix: { in: 'body', type: 'string', description: 'Only objects under this prefix.' }, limit: { in: 'body', type: 'integer', description: 'At most this many objects a page.' } }, result: { objects: [{ name: 'string', 'id?': 'string', 'key?': 'string', 'bucket_id?': 'string', 'version?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'last_accessed_at?': 'string' }] } },
    'objects.create': { docs: 'https://supabase.com/docs/guides/storage/uploads/standard-uploads', method: 'POST', kind: 'write', path: '/object/{bucketName}/{path}', params: { ...object, bucketName: { ...object.bucketName, description: 'The bucket the file goes in. The file is as public as this bucket: in a bucket its owner has made public, anyone with the file\'s address can read it.' }, file: { in: 'body', type: 'bytes', required: true, description: "The file's bytes; its type is the Blob's, else application/octet-stream." } }, result: { Key: 'string', 'Id?': 'string', 'version?': 'string' } },
    'objects.download': { docs: 'https://supabase.com/docs/guides/storage/serving/downloads', path: '/object/authenticated/{bucketName}/{path}', params: object, result: 'bytes' },
  },
});
