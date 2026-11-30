import { defineProvider } from '../catalogue.js';

/** Backblaze B2's S3-Compatible API: one bucket per connection, SigV4, on a standard application key. A key limited to
 * one bucket lists only it; listing every bucket needs listAllBucketNames, and the master key is refused:
 * https://www.backblaze.com/docs/cloud-storage-s3-compatible-app-keys Owner, checksums left out; region as endpoint:
 * https://www.backblaze.com/docs/cloud-storage-use-the-aws-sdk-for-javascript-v3-with-backblaze-b2 */
const ref = 'https://www.backblaze.com/apidocs/s3-list-objects-v2';

export const backblazeb2 = defineProvider({
  id: 'backblazeb2', name: 'Backblaze B2', docs: 'https://www.backblaze.com/apidocs/introduction-to-the-s3-compatible-api',
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', help: "Your account's region, as in the bucket's Endpoint s3.<region>.backblazeb2.com, such as us-west-004." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name." },
    { name: 'accessKeyId', title: 'Key ID', help: 'The keyID of an application key. The master application key does not work here.' },
    { name: 'secretAccessKey', title: 'Application key', secret: true,
      help: 'Its applicationKey. Allow it this bucket alone, with no file name prefix (a key held to a prefix cannot connect): with listFiles it only lists file names and their details, the app needs nothing more. readFiles would let the key download every file in the bucket, and writeFiles and deleteFiles upload and delete them.' }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.{region}.backblazeb2.com', host: '*.backblazeb2.com', xml: true, retry: {} },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  errors: { detail: 'Error.Code' },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: {
    'objects.list': { docs: ref, path: '/', paging: 'token', records: 'ListBucketResult.Contents',
      params: { 'list-type': { in: 'query', type: '2', required: true, description: 'Must be set to 2 for V2 object list.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
  },
});
