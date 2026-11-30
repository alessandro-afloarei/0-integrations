import { defineProvider } from '../catalogue.js';

/** Tigris: one bucket per connection, SigV4 with the region `auto`. Its terms license the service "only for User's
 * internal use". A ReadOnly key reads every object of its bucket; a Dashboard key can also create buckets and keys:
 * https://www.tigrisdata.com/docs/concepts/authnz/ https://www.tigrisdata.com/docs/iam/manage-access-key/
 * Lists are ListObjectsV2 (https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html); owner left out. */
const ref = 'https://www.tigrisdata.com/docs/api/s3/';

export const tigris = defineProvider({
  id: 'tigris', name: 'Tigris', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'bucket', title: 'Bucket', help: "The bucket's name, as in <bucket>.t3.storage.dev. A name holding a dot (.) cannot connect." },
    { name: 'accessKeyId', title: 'Access key ID', help: 'The Access Key ID of a Tigris access key (it starts with tid_).' },
    { name: 'secretAccessKey', title: 'Secret access key', secret: true,
      help: 'Its Secret Access Key. Give the key the ReadOnly role on this bucket alone: the app only lists it, though ReadOnly also lets the key read every object in it. A key made in the Dashboard can also create buckets, list every bucket and create other keys until its default allowed operations are turned off. An Editor or Admin key reaches far more, and an Editor reads stored credentials.' }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: 'auto', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.t3.storage.dev', host: '*.t3.storage.dev', xml: true },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  // The Authorization header a bucket's notifications send, "Bearer <token>" or "Basic <base64>" as set in the
  // Dashboard, compared whole; nothing is signed and no id dedupes a retry:
  // https://www.tigrisdata.com/docs/buckets/object-notifications/
  webhook: { kind: 'token', header: 'authorization' },
  operations: {
    'objects.list': { docs: 'https://www.tigrisdata.com/docs/objects/global-user-metadata/', path: '/', paging: 'token',
      records: 'ListBucketResult.Contents',
      params: { 'list-type': { in: 'query', type: '2', required: true, description: 'ListObjectsV2.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
  },
});
