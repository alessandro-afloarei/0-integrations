import { defineProvider } from '../catalogue.js';

/** Scaleway Object Storage: one bucket per connection, SigV4. A key acts as its IAM user or application, whose
 * permission sets reach every bucket of the Project: https://www.scaleway.com/en/docs/object-storage/access-control/understanding-access-control/
 * Regions: https://www.scaleway.com/en/docs/object-storage/api-clients/cli-tools-and-clients/ The list is ListObjects,
 * one page (no page names its cursor); owner left out. */
const ref = 'https://www.scaleway.com/en/docs/object-storage/api-clients/s3-api-support/';

export const scaleway = defineProvider({
  id: 'scaleway', name: 'Scaleway Object Storage', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: ['fr-par', 'nl-ams', 'pl-waw', 'it-mil'], help: "The bucket's region, as in <bucket>.s3.<region>.scw.cloud." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name. A name holding a dot (.) cannot connect: its host's certificate does not match it." },
    { name: 'accessKeyId', title: 'Access key', help: "The access key of a Scaleway API key whose preferred Project is the bucket's." },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: "Its secret key. Make the key for an IAM application given ObjectStorageObjectsRead in the bucket's Project: the app only lists this bucket, though that permission also lets the key read every object of every bucket in the Project. A bucket policy can hold a key to one bucket, but then shuts out everyone it does not name. A key with ObjectStorageFullAccess can also write and delete." }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.{region}.scw.cloud', host: ['*.s3.fr-par.scw.cloud', '*.s3.nl-ams.scw.cloud', '*.s3.pl-waw.scw.cloud',
    '*.s3.it-mil.scw.cloud'], xml: true },
  identify: { request: { path: '/' } },
  operations: {
    'objects.list': { docs: 'https://www.scaleway.com/en/docs/object-storage/api-clients/bucket-operations/#listobjects', path: '/',
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'IsTruncated?': 'string' } } },
  },
});
