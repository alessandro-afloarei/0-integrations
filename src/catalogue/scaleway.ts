import { defineProvider } from '../catalogue.js';

/** Scaleway Object Storage: one bucket per connection, SigV4; its terms say "Keep its authentication means secret".
 * A key reaches what its IAM user or application may in every bucket of the Project; ListObjects, one page, no owner:
 * https://www.scaleway.com/en/docs/object-storage/access-control/understanding-access-control/
 * Regions: https://www.scaleway.com/en/docs/object-storage/api-clients/cli-tools-and-clients/ */
const ref = 'https://www.scaleway.com/en/docs/object-storage/api-clients/s3-api-support/';

export const scaleway = defineProvider({
  id: 'scaleway', name: 'Scaleway Object Storage', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: ['fr-par', 'nl-ams', 'pl-waw', 'it-mil'], help: "The bucket's region, as in <bucket>.s3.<region>.scw.cloud." },
    { name: 'bucket', title: 'Bucket', help: "The bucket's name. A name holding a dot (.) or a capital letter cannot connect: its host's certificate does not match a dot, and a host is sent in lowercase." },
    { name: 'accessKeyId', title: 'Access key', help: "The access key of a Scaleway API key whose preferred Project is the bucket's." },
    { name: 'secretAccessKey', title: 'Secret key', secret: true,
      help: "Its secret key. Make the key for an IAM application given ObjectStorageObjectsRead in the bucket's Project: the app lists this bucket, reads an object's metadata and downloads an object, each refused without that permission. That permission also lets the key read every object of every bucket in the Project, with its versions, tags, access control list (ACL), attributes, legal hold and retention, each bucket's object lock settings, and the multipart uploads in progress and their parts. If the bucket has a bucket policy, the policy must allow this application s3:ListBucket, and s3:GetObject to read an object's metadata or download an object (each refused without it; s3:GetObject lets the key do both for every object in the bucket), since such a bucket allows only what its policy names. A key with ObjectStorageFullAccess can also write and delete." }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.{region}.scw.cloud', host: ['*.s3.fr-par.scw.cloud', '*.s3.nl-ams.scw.cloud', '*.s3.pl-waw.scw.cloud',
    '*.s3.it-mil.scw.cloud'], xml: true },
  identify: { request: { path: '/' } },
  operations: {
    'objects.list': { docs: 'https://www.scaleway.com/en/docs/object-storage/api-clients/bucket-operations/#listobjects', path: '/',
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'string',
        'StorageClass?': 'string' }], 'IsTruncated?': 'string' } } },
    // HeadObject: its sample answer's headers. No page says what a missing object answers; a HEAD's error carries no
    // code, so a bucket that no longer exists answers as a missing object does. `x-amz-meta-*` left out.
    // ObjectStorageObjectsRead's actions, for the help:
    // https://www.scaleway.com/en/docs/object-storage/access-control/s3-iam-permissions-equivalence/
    'objects.get': { docs: 'https://www.scaleway.com/en/docs/object-storage/api-clients/object-operations/#headobject', method: 'HEAD', path: '/{key}',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'etag?': 'string', 'last-modified?': 'string' } },
    // GetObject: its sample request and answer; in ObjectStorageObjectsRead, s3:GetObject in a bucket policy. No page
    // says what a missing object answers: a 404 is `not_found`. No range, condition or version value is sent.
    'objects.download': { docs: 'https://www.scaleway.com/en/docs/object-storage/api-clients/object-operations/#getobject', path: '/{key}', result: 'bytes',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } } },
  },
});
