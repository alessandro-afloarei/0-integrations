import { defineProvider } from '../catalogue.js';

/** DigitalOcean Spaces: one bucket per connection, on the bucket's own host, every request signed with SigV4. A Limited
 * access key reaches only the buckets it names; a Full access key every bucket and its settings, and only it lists
 * buckets: https://docs.digitalocean.com/products/spaces/how-to/manage-access/ An object's owner and checksums are left
 * out. Regions: Standard Storage in https://docs.digitalocean.com/products/spaces/details/availability/ */
const ref = 'https://docs.digitalocean.com/reference/api/spaces/';

export const digitaloceanspaces = defineProvider({
  id: 'digitaloceanspaces', name: 'DigitalOcean Spaces', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: ['nyc3', 'ams3', 'sfo2', 'sfo3', 'sgp1', 'lon1', 'fra1', 'tor1', 'blr1', 'syd1', 'atl1', 'ric1', 'mkc1'], help: "The bucket's region, as in <bucket>.<region>.digitaloceanspaces.com." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name, without dots." },
    { name: 'accessKeyId', title: 'Access key', help: 'The access key of a Spaces key pair.' },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: 'Its secret. Create a Limited access key with Read on this bucket alone: the app only lists it. A Full access key reaches every bucket of the account and its settings.' }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.{region}.digitaloceanspaces.com', host: ['*.nyc3.digitaloceanspaces.com', '*.ams3.digitaloceanspaces.com',
    '*.sfo2.digitaloceanspaces.com', '*.sfo3.digitaloceanspaces.com', '*.sgp1.digitaloceanspaces.com', '*.lon1.digitaloceanspaces.com',
    '*.fra1.digitaloceanspaces.com', '*.tor1.digitaloceanspaces.com', '*.blr1.digitaloceanspaces.com', '*.syd1.digitaloceanspaces.com',
    '*.atl1.digitaloceanspaces.com', '*.ric1.digitaloceanspaces.com', '*.mkc1.digitaloceanspaces.com'], xml: true, retry: {} },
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
