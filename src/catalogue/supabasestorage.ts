import { defineProvider } from '../catalogue.js';

/** Supabase Storage: a project's secret key on the `apikey` header, for a server only: it bypasses Row Level Security
 * and reaches every bucket and object of the project (https://supabase.com/docs/guides/api/api-keys). Identify checks it
 * on the bucket list. A bucket's owner is left out; a download hands over the object's bytes, never a link. An app the
 * account holder connects is one of the agents its terms let use the service: https://supabase.com/terms */
const ref = 'https://supabase.github.io/storage/';
const object = { bucketName: { in: 'path', type: 'string', required: true },
  path: { in: 'path', type: 'string', required: true, segments: true, description: "The object's path in the bucket, its folders split by `/`." } } as const;

export const supabasestorage = defineProvider({
  id: 'supabasestorage', name: 'Supabase Storage', docs: 'https://supabase.com/docs/guides/api/api-keys',
  categories: ['storage'],
  fields: [{ name: 'projectRef', title: 'Project ref', help: 'The first part of your project\'s URL: <project ref>.supabase.co.' },
    { name: 'secretKey', title: 'Secret key', secret: true,
      help: 'A secret key (sb_secret_…) from Settings > API Keys. It bypasses Row Level Security and reaches every bucket of the project: keep it on your server.' }],
  auth: [{ kind: 'key', send: { header: 'apikey', value: '{secretKey}' } }],
  http: { baseUrl: 'https://{projectRef}.supabase.co/storage/v1', host: '*.supabase.co' },
  identify: { request: { path: '/bucket/', query: { limit: '1' } } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' } } },
  operations: {
    'buckets.list': { docs: ref, path: '/bucket/', paging: 'offset', params: { limit: { in: 'query', type: 'integer' } },
      result: [{ id: 'string', name: 'string', 'public?': 'boolean', 'type?': 'string', 'versioning_status?': 'string',
        'file_size_limit?': 'integer', 'allowed_mime_types?': ['string'], 'created_at?': 'string', 'updated_at?': 'string' }] },
    // Adds a new object at a path not in use: a path already in use answers 400 Asset Already Exists. `x-upsert` is fixed
    // to `false`, the value the upload's `upsert` option takes off (the page names the option and the header as one), so
    // an app's own `x-upsert: true` header never turns the upload into an overwrite: the operation's header goes over it.
    'objects.create': { docs: 'https://supabase.com/docs/guides/storage/uploads/standard-uploads', method: 'POST', kind: 'write',
      path: '/object/{bucketName}/{path}', params: { ...object, file: { in: 'body', type: 'bytes', required: true,
        description: "The file's bytes; its type is the Blob's, else application/octet-stream." },
      'x-upsert': { in: 'header', type: 'false', required: true, description: 'A path already in use is an error, never replaced.' } },
      result: { Key: 'string', 'Id?': 'string', 'version?': 'string' } },
    'objects.download': { docs: 'https://supabase.com/docs/guides/storage/serving/downloads', path: '/object/authenticated/{bucketName}/{path}',
      params: object, result: 'bytes' },
  },
});
