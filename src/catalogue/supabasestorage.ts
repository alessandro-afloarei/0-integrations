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
  // A throttled request, `SlowDown` (503): "Reduce the request rate or implement exponential backoff and retry
  // mechanisms to handle throttling." (https://supabase.com/docs/guides/storage/debugging/error-codes)
  http: { baseUrl: 'https://{projectRef}.supabase.co/storage/v1', host: '*.supabase.co', retry: {} },
  identify: { request: { path: '/bucket/', query: { limit: '1' } } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' } },
    cursor: { kind: 'cursor', next: 'nextCursor', more: 'hasNext', send: { body: 'cursor' } } },
  operations: {
    'buckets.list': { docs: ref, path: '/bucket/', paging: 'offset', params: { limit: { in: 'query', type: 'integer' } },
      result: [{ id: 'string', name: 'string', 'public?': 'boolean', 'type?': 'string', 'versioning_status?': 'string',
        'file_size_limit?': 'integer', 'allowed_mime_types?': ['string'], 'created_at?': 'string', 'updated_at?': 'string' }] },
    // Adds a new, private bucket: a name in use is refused, `BucketAlreadyExists`, 409
    // (https://supabase.com/docs/guides/storage/debugging/error-codes), and `public` is fixed off.
    'buckets.create': { docs: ref, method: 'POST', kind: 'write', path: '/bucket/',
      params: { name: { in: 'body', type: 'string', required: true, description: "The new bucket's name." },
        public: { in: 'body', type: false, required: true, description: 'The bucket stays private: its files are reached only through access control.' } },
      result: { name: 'string' } },
    // A walk under a prefix. A listing's folders, an object's owner and its open `metadata` are left out.
    'objects.list': { docs: ref, method: 'POST', kind: 'read', path: '/object/list-v2/{bucketName}', paging: 'cursor', records: 'objects',
      params: { bucketName: object.bucketName, prefix: { in: 'body', type: 'string', description: 'Only objects under this prefix.' },
        limit: { in: 'body', type: 'integer', description: 'At most this many objects a page.' } },
      result: { objects: [{ name: 'string', 'id?': 'string', 'key?': 'string', 'bucket_id?': 'string', 'version?': 'string',
        'created_at?': 'string', 'updated_at?': 'string', 'last_accessed_at?': 'string' }] } },
    // Adds a new object at a path not in use. A path in use is refused: "the default behavior is to return a `400 Asset
    // Already Exists` error" (https://supabase.com/docs/guides/storage/uploads/standard-uploads). Overwriting happens
    // only when a request asks for it with the `x-upsert` header, and the entry sends none. It declares none either,
    // not even `false`: the pages show the header only as `true`, and "If you provide the `x-upsert` header the last
    // client to complete the upload will succeed instead". The entry's rules bind what the entry sends: a header an app
    // adds through its own client options is the app's own request, as a raw call is.
    // The object is as public as its bucket. "Buckets are private by default."; in a bucket its owner made public,
    // "Anyone with the asset URL can access the file." (https://supabase.com/docs/guides/storage/buckets/fundamentals).
    // `buckets.create` makes only private buckets.
    'objects.create': { docs: 'https://supabase.com/docs/guides/storage/uploads/standard-uploads', method: 'POST', kind: 'write',
      path: '/object/{bucketName}/{path}', params: { ...object,
        bucketName: { ...object.bucketName, description: 'The bucket the file goes in. The file is as public as this bucket: in a bucket its owner has made public, anyone with the file\'s address can read it.' },
        file: { in: 'body', type: 'bytes', required: true,
          description: "The file's bytes; its type is the Blob's, else application/octet-stream." } },
      result: { Key: 'string', 'Id?': 'string', 'version?': 'string' } },
    'objects.download': { docs: 'https://supabase.com/docs/guides/storage/serving/downloads', path: '/object/authenticated/{bucketName}/{path}',
      params: object, result: 'bytes' },
  },
});
