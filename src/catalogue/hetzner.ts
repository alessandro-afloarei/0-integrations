import { defineProvider } from '../catalogue.js';

/** Hetzner Object Storage: one bucket per connection on its own host (it "has to be the Bucket domain"), every request
 * signed with SigV4. By default a key pair reads and writes every bucket of its project:
 * https://docs.hetzner.com/storage/object-storage/faq/s3-credentials/ An object's owner and checksums are left out. The
 * list is ListObjectsV2, a standard S3 action: https://docs.hetzner.com/storage/object-storage/supported-actions/ */
const ref = 'https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html';

export const hetzner = defineProvider({
  id: 'hetzner', name: 'Hetzner Object Storage', docs: 'https://docs.hetzner.com/storage/object-storage/getting-started/using-curl/',
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Location', choices: ['fsn1', 'nbg1', 'hel1'], help: "The bucket's location, as in <bucket>.<location>.your-objectstorage.com." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name, without dots." },
    { name: 'accessKeyId', title: 'Access key', help: 'The access key of an S3 key pair.' },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: "Its secret. By default a key pair reads and writes every bucket of its project. For this bucket alone, make the key in another project and let the bucket's policy allow it s3:ListBucket: the app only lists it." }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.{region}.your-objectstorage.com',
    host: ['*.fsn1.your-objectstorage.com', '*.nbg1.your-objectstorage.com', '*.hel1.your-objectstorage.com'], xml: true, retry: {} },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: {
    'objects.list': { docs: ref, path: '/', paging: 'token', records: 'ListBucketResult.Contents',
      params: { 'list-type': { in: 'query', type: '2', required: true, description: 'ListObjectsV2.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
  },
});
