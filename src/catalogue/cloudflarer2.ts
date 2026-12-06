import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://developers.cloudflare.com/api/resources/r2/subresources/buckets';
const jurisdiction = { 'cf-r2-jurisdiction': { in: 'header', type: 'string', enum: ['default', 'eu', 'us', 'fedramp', 'fedramp-high'], description: 'The jurisdiction the bucket was created in.' } } as const;
const bucket = { bucket_name: pathStr } as const;
export const cloudflarer2 = defineProvider({
  id: 'cloudflarer2', name: 'Cloudflare R2', docs: `${ref}/methods/list/`, categories: ['storage'],
  fields: [{ name: 'accountId', title: 'Account ID', help: 'Your Cloudflare account ID, shown in the dashboard.' }, { name: 'apiToken', title: 'API token', secret: true, help: 'An account or user API token with the Workers R2 Storage Read permission, the narrowest the REST API takes: it reads every bucket of the account and each object\'s content.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{accountId}', retry: { onlyStated: true } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/r2/buckets', query: { per_page: '1' } } },
  paging: { buckets: { kind: 'cursor', next: 'result_info.cursor', send: { query: 'cursor' } }, objects: { kind: 'cursor', next: 'result_info.cursor', more: 'result_info.is_truncated', send: { query: 'cursor' } } },
  operations: {
    'buckets.list': { docs: `${ref}/methods/list/`, path: '/r2/buckets', paging: 'buckets', records: 'result.buckets', params: { ...jurisdiction, per_page: { in: 'query', type: 'integer', description: 'At most 1000 buckets a page.' }, name_contains: { in: 'query', type: 'string', description: 'Only buckets whose name holds this phrase.' } }, result: { result: { buckets: [{ name: 'string', 'creation_date?': 'string', 'location?': 'string', 'jurisdiction?': 'string', 'storage_class?': 'string' }] } } },
    'objects.list': { docs: `${ref}/subresources/objects/methods/list/`, path: '/r2/buckets/{bucket_name}/objects', paging: 'objects', records: 'result', params: { ...bucket, ...jurisdiction, prefix: { in: 'query', type: 'string', description: 'Only objects whose key begins with this prefix.' }, delimiter: { in: 'query', type: 'string', description: 'A single character that groups keys under a common prefix.' }, per_page: { in: 'query', type: 'integer', description: 'At most 1000 objects a page.' } }, result: { result: [{ key: 'string', 'size?': 'number', 'etag?': 'string', 'last_modified?': 'string', 'storage_class?': 'string', 'http_metadata?': { 'contentType?': 'string' } }] } },
    'objects.download': { docs: `${ref}/subresources/objects/methods/get/`, path: '/r2/buckets/{bucket_name}/objects/{object_key}', params: { ...bucket, ...jurisdiction, object_key: { in: 'path', type: 'string', required: true, segments: true, description: "The object's key, its slashes kept." } }, result: 'bytes' },
  },
});
