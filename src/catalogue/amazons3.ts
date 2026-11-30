import { defineProvider } from '../catalogue.js';

/** Amazon S3, one bucket per connection, SigV4; a key reaches what its IAM policy allows; owner, checksums left out.
 * IAM says "Do not give Example Corp access to an IAM user and its long-term credentials" (a role waits):
 * https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html
 * agents clause: https://aws.amazon.com/agreement/ Regions: https://docs.aws.amazon.com/general/latest/gr/s3.html */
const ref = 'https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html';

export const amazons3 = defineProvider({
  id: 'amazons3', name: 'Amazon S3', docs: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/VirtualHosting.html',
  categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: [
    'us-east-2', 'us-east-1', 'us-west-1', 'us-west-2', 'af-south-1', 'ap-east-1', 'ap-south-2', 'ap-southeast-3',
    'ap-southeast-5', 'ap-southeast-4', 'ap-south-1', 'ap-southeast-6', 'ap-northeast-3', 'ap-northeast-2',
    'ap-southeast-1', 'ap-southeast-2', 'ap-east-2', 'ap-southeast-7', 'ap-northeast-1', 'ca-central-1', 'ca-west-1',
    'eu-central-1', 'eu-west-1', 'eu-west-2', 'eu-south-1', 'eu-west-3', 'eu-south-2', 'eu-north-1', 'eu-central-2',
    'il-central-1', 'mx-central-1', 'me-south-1', 'me-central-1', 'sa-east-1', 'us-gov-east-1', 'us-gov-west-1'],
  help: "The bucket's region, as in <bucket>.s3.<region>.amazonaws.com." },
  { name: 'bucket', title: 'Bucket', help: "The bucket's name. A name holding a dot (.) cannot connect: its host's certificate does not match it. Nor can a directory bucket (S3 Express One Zone). Nor can an older bucket whose name holds a capital letter or an underscore." },
  { name: 'accessKeyId', title: 'Access key ID', help: 'The access key ID of an IAM user made for this app alone.' },
  { name: 'secretAccessKey', title: 'Secret access key', secret: true,
    help: "Its secret access key. Give that IAM user a policy that allows s3:ListBucket on this bucket and nothing else: the app lists the bucket's objects, and that permission does not open them. Reading an object's metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject on the bucket's objects, and is refused without it. s3:GetObject lets the key do both for every object in the bucket, and also read an object's attributes, the parts of an object uploaded in parts and its torrent file, query an object's contents with SQL, and sign links that let anyone download an object for a while. A download of an object encrypted with a customer managed AWS KMS key is also refused unless the IAM user may use kms:Decrypt on that key. Your account's root user has complete access to every bucket and setting, so never use its key. AWS advises a role, not an IAM user's key, for another company's service; replace this key when needed." }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{bucket}.s3.{region}.amazonaws.com', host: [
    '*.s3.us-east-2.amazonaws.com', '*.s3.us-east-1.amazonaws.com', '*.s3.us-west-1.amazonaws.com',
    '*.s3.us-west-2.amazonaws.com', '*.s3.af-south-1.amazonaws.com', '*.s3.ap-east-1.amazonaws.com',
    '*.s3.ap-south-2.amazonaws.com', '*.s3.ap-southeast-3.amazonaws.com', '*.s3.ap-southeast-5.amazonaws.com',
    '*.s3.ap-southeast-4.amazonaws.com', '*.s3.ap-south-1.amazonaws.com', '*.s3.ap-southeast-6.amazonaws.com',
    '*.s3.ap-northeast-3.amazonaws.com', '*.s3.ap-northeast-2.amazonaws.com', '*.s3.ap-southeast-1.amazonaws.com',
    '*.s3.ap-southeast-2.amazonaws.com', '*.s3.ap-east-2.amazonaws.com', '*.s3.ap-southeast-7.amazonaws.com',
    '*.s3.ap-northeast-1.amazonaws.com', '*.s3.ca-central-1.amazonaws.com', '*.s3.ca-west-1.amazonaws.com',
    '*.s3.eu-central-1.amazonaws.com', '*.s3.eu-west-1.amazonaws.com', '*.s3.eu-west-2.amazonaws.com',
    '*.s3.eu-south-1.amazonaws.com', '*.s3.eu-west-3.amazonaws.com', '*.s3.eu-south-2.amazonaws.com',
    '*.s3.eu-north-1.amazonaws.com', '*.s3.eu-central-2.amazonaws.com', '*.s3.il-central-1.amazonaws.com',
    '*.s3.mx-central-1.amazonaws.com', '*.s3.me-south-1.amazonaws.com', '*.s3.me-central-1.amazonaws.com',
    '*.s3.sa-east-1.amazonaws.com', '*.s3.us-gov-east-1.amazonaws.com', '*.s3.us-gov-west-1.amazonaws.com'],
  xml: true, retry: {} },
  identify: { request: { path: '/', query: { 'list-type': '2', 'max-keys': '1' } } },
  errors: { detail: 'Error.Code' },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: {
    'objects.list': { docs: ref, path: '/', paging: 'token', records: 'ListBucketResult.Contents',
      params: { 'list-type': { in: 'query', type: '2', required: true, description: 'ListObjectsV2.' },
        prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' },
        'max-keys': { in: 'query', type: 'integer', description: 'At most 1,000 objects a page.' } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', 'LastModified?': 'string', 'ETag?': 'string', 'Size?': 'integer',
        'StorageClass?': 'string' }], 'NextContinuationToken?': 'string' } } },
    // HeadObject: "identical to the GET response except that there is no response body"; a key that can list the bucket
    // gets 404 for a missing object. Its error "returns a generic code" with no body, so a bucket that no longer exists
    // also answers null. `x-amz-meta-*` and checksums left out. What s3:GetObject allows, and its links:
    // https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-with-s3-policy-actions.html
    // https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html
    'objects.get': { docs: 'https://docs.aws.amazon.com/AmazonS3/latest/API/API_HeadObject.html', method: 'HEAD', path: '/{key}', notFound: 'null',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'etag?': 'string', 'last-modified?': 'string' } },
    // GetObject, on s3:GetObject as objects.get; a key that can list the bucket gets 404 for a missing object, which a
    // download answers as `not_found`. An object encrypted with a customer managed KMS key also needs kms:Decrypt.
    // No range, condition, version or `response-*` value is sent.
    'objects.download': { docs: 'https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html', path: '/{key}', result: 'bytes',
      params: { key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, each `/` in it kept." } } },
  },
});
