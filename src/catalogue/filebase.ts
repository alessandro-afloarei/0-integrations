import { defineProvider } from '../catalogue.js';

/** Filebase's S3 API, SigV4, region auto. Its one key pair a person has gives "full read-write access to every bucket
 * on your account": https://filebase.com/docs/get-started/access-keys The terms say "not disclose your password or
 * private keys to any third party": https://filebase.com/terms-of-service/ Owners and checksums are left out; paging:
 * https://filebase.com/docs/s3-api/compatibility-matrix */
const ops = 'https://filebase.com/docs/s3-api/supported-operations';

export const filebase = defineProvider({
  id: 'filebase', name: 'Filebase', docs: 'https://filebase.com/docs/s3-api/overview',
  categories: ['storage'],
  fields: [{ name: 'accessKeyId', title: 'Access key', help: 'The Access Key shown under Access Keys in the Filebase console.' },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: 'Its Secret Key. Filebase gives one key pair per account, and it can read, change and delete every bucket and file of the account: the app only lists them.' }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: 'auto', service: 's3' } } }],
  http: { baseUrl: 'https://s3.filebase.io', xml: true, retry: {} },
  identify: { request: { path: '/' } },
  errors: { detail: 'Error.Code' },
  paging: {
    buckets: { kind: 'cursor', next: 'ListAllMyBucketsResult.ContinuationToken', send: { query: 'continuation-token' } },
    objects: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } },
  },
  operations: {
    'buckets.list': { docs: ops, path: '/', paging: 'buckets', records: 'ListAllMyBucketsResult.Buckets.Bucket',
      params: { prefix: { in: 'query', type: 'string', description: 'Only buckets whose name begins with this prefix.' },
        'max-buckets': { in: 'query', type: 'integer', description: 'At most this many buckets a page, 1 to 10,000.' } },
      result: { ListAllMyBucketsResult: { Buckets: { Bucket: [{ Name: 'string', 'CreationDate?': 'string' }] },
        'ContinuationToken?': 'string' } } },
    'objects.list': { docs: ops, path: '/{bucket}', paging: 'objects', records: 'ListBucketResult.Contents',
      params: { bucket: { in: 'path', type: 'string', required: true, description: "The bucket's name." },
        'list-type': { in: 'query', type: '2', required: true, description: 'ListObjectsV2.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
  },
});
