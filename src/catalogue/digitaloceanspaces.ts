import { defineProvider } from '../catalogue.js';

/** DigitalOcean Spaces: one bucket per connection, SigV4. A Limited access key's Read reaches every object of its
 * buckets, a Full one all buckets and their settings:
 * https://docs.digitalocean.com/products/spaces/how-to/manage-access/
 * Regions: https://docs.digitalocean.com/products/spaces/details/availability/ */
const ref = 'https://docs.digitalocean.com/reference/api/spaces/';

export const digitaloceanspaces = defineProvider({
  id: 'digitaloceanspaces', name: 'DigitalOcean Spaces', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: ['nyc3', 'ams3', 'sfo2', 'sfo3', 'sgp1', 'lon1', 'fra1', 'tor1', 'blr1', 'syd1', 'atl1', 'ric1', 'mkc1'], help: "The bucket's region, as in <bucket>.<region>.digitaloceanspaces.com." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name. A name holding a dot (.) or a capital letter cannot connect: its host's certificate does not match a dot, and a host is sent in lowercase." },
    { name: 'accessKeyId', title: 'Access key', help: 'The access key of a Spaces key pair.' },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: "Its secret. Create a Limited access key with Read on this bucket alone: the app lists it, reads an object's metadata and downloads an object, each refused without Read. Read lets the key do both for every object in it, and also read its object versions, the tags applied to an object, an object's access control list (ACL), in-progress multipart uploads and the parts already uploaded, and the bucket's region and versioning state. A bucket with a bucket policy takes no Limited access key. A Full access key reaches every bucket of the account and its settings." }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.{region}.digitaloceanspaces.com', host: ['*.nyc3.digitaloceanspaces.com', '*.ams3.digitaloceanspaces.com',
    '*.sfo2.digitaloceanspaces.com', '*.sfo3.digitaloceanspaces.com', '*.sgp1.digitaloceanspaces.com', '*.lon1.digitaloceanspaces.com',
    '*.fra1.digitaloceanspaces.com', '*.tor1.digitaloceanspaces.com', '*.blr1.digitaloceanspaces.com', '*.syd1.digitaloceanspaces.com',
    '*.atl1.digitaloceanspaces.com', '*.ric1.digitaloceanspaces.com', '*.mkc1.digitaloceanspaces.com'], xml: true, retry: {} },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  operations: {
    // Owner and checksums left out. A list is one page: "The Spaces API does not currently support `list-objects-v2`
    // pagination." https://docs.digitalocean.com/products/spaces/details/limits/
    'objects.list': { docs: ref, path: '/',
      params: { 'list-type': { in: 'query', type: '2', required: true, description: 'ListObjectsV2.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'integer',
        'StorageClass?': 'string' }], 'IsTruncated?': 'boolean' } } },
    // HeadObject, "Based on AWS HeadObject": "identical to the GET response except that there is no response body".
    // A key that can list the bucket gets 404 for a missing object. A HEAD's error carries no code, so a bucket that no
    // longer exists also answers null. An object's own `x-amz-meta-*` headers left out.
    'objects.get': { docs: ref, method: 'HEAD', path: '/{key}', notFound: 'null',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'etag?': 'string', 'last-modified?': 'string' } },
    // GetObject: "Retrieves an object. Based on AWS GetObject. Requires Read (Objects) permissions." A missing object
    // is `not_found`, its error code kept.
    'objects.download': { docs: ref, path: '/{key}', result: 'bytes',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } } },
  },
});
