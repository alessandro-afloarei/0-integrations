import { defineProvider } from '../catalogue.js';

/** Tigris: one bucket per connection, SigV4 with the region `auto`; its terms license it "only for User's internal
 * use". A ReadOnly key reads every object and can presign; the narrowest key lists through an IAM policy alone:
 * https://www.tigrisdata.com/docs/concepts/authnz/ https://www.tigrisdata.com/docs/iam/manage-access-key/
 * Lists are ListObjectsV2 (https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html); owner left out. */
const ref = 'https://www.tigrisdata.com/docs/api/s3/';

export const tigris = defineProvider({
  id: 'tigris', name: 'Tigris', docs: ref,
  categories: ['storage'],
  fields: [{ name: 'bucket', title: 'Bucket', help: "The bucket's name, as in <bucket>.t3.storage.dev. A name holding a dot (.) or a capital letter cannot connect." },
    { name: 'accessKeyId', title: 'Access key ID', help: 'The Access Key ID of a Tigris access key (it starts with tid_).' },
    { name: 'secretAccessKey', title: 'Secret access key', secret: true,
      help: 'Its Secret Access Key. Make the key with no bucket role, turn its Default allowed operations off, and attach an IAM policy allowing only s3:ListBucket on this bucket (an organization admin makes the policy): the app lists the bucket, and that key reads no object. Reading an object\'s metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject in that policy, and is refused without it; s3:GetObject lets the key do both for every object in the bucket. A ReadOnly key on the bucket also reads every object in it, and can create presigned URLs, snapshots and forks and restore archived objects. A key whose default allowed operations are on can also create buckets, list every bucket, and create other keys and policies. An Editor or Admin key reaches far more, and an Editor reads stored credentials.' }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: 'auto', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.t3.storage.dev', host: '*.t3.storage.dev', xml: true },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  errors: { detail: 'Error.Code' },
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
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'integer',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
    // HeadObject (Tigris's table), on s3:GetObject: https://www.tigrisdata.com/docs/iam/policies/supported-actions/
    // Its answer's size, type and time: https://www.tigrisdata.com/docs/ai-agents/python-s3-sdk/ Its ETag:
    // https://www.tigrisdata.com/docs/ai-agents/skills/tigris-python-sdk/ The header names are HTTP's own. A missing
    // key is 404 (Tigris's table, for GetObject); a HEAD's error carries no code, so a bucket that no longer exists
    // also answers null. `x-amz-meta-*` and `X-Tigris-*` left out.
    'objects.get': { docs: ref, method: 'HEAD', path: '/{key}', notFound: 'null',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'etag?': 'string', 'last-modified?': 'string' } },
    // GetObject (Tigris's table; a missing key is 404, a download's `not_found`), on s3:GetObject as objects.get; the
    // object's bytes as its Python guide reads them: https://www.tigrisdata.com/docs/ai-agents/python-s3-sdk/ An
    // object's address on the bucket's host: https://www.tigrisdata.com/docs/partner-integrations/
    // No range, condition or version value is sent.
    'objects.download': { docs: ref, path: '/{key}', result: 'bytes',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } } },
  },
});
