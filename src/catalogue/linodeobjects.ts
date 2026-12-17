import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://techdocs.akamai.com/linode-api/reference';
export const linodeobjects = defineProvider({
  id: 'linodeobjects', name: 'Akamai Object Storage', docs: `${ref}/get-started`, categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.linode.com/oauth/authorize', tokenUrl: 'https://login.linode.com/oauth/token', authorizeParams: { response_type: 'code' } }, { kind: 'key', fields: [{ name: 'personalAccessToken', title: 'Personal access token', secret: true, help: 'A personal access token for your own account, with Read Only access to Object Storage, made in Cloud Manager under your profile, then API Tokens.' }] }],
  scopes: { default: ['object_storage:read_only'] },
  http: { baseUrl: 'https://api.linode.com/v4', retry: { onlyStated: true } },
  identify: { request: { path: '/profile' }, id: 'uid', name: 'username' },
  paging: { pages: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'pages' } }, marker: { kind: 'cursor', next: 'next_marker', more: 'is_truncated', send: { query: 'marker' } } },
  operations: {
    'buckets.list': { docs: `${ref}/get-object-storage-buckets`, path: '/object-storage/buckets', paging: 'pages', records: 'data', result: { data: [{ label: 'string', 'region?': 'string', 'created?': 'string', 'objects?': 'integer', 'size?': 'integer', 'endpoint_type?': 'string' }] } },
    'objects.list': { docs: `${ref}/get-object-storage-bucket-content`, path: '/object-storage/buckets/{regionId}/{bucket}/object-list', paging: 'marker', records: 'data', params: { regionId: { in: 'path', type: 'string', required: true, description: "The bucket's region, its `region` in the bucket list." }, bucket: { in: 'path', type: 'string', required: true, description: "The bucket's name, its `label`." }, prefix: { in: 'query', type: 'string', description: 'Only objects whose name starts with this prefix.' }, delimiter: { in: 'query', type: 'string', description: 'Names end at the first occurrence of this character, as folders.' }, page_size: { in: 'query', type: 'integer', description: '25 to 500 objects a page, 100 by default.' } }, result: { data: [{ name: 'string', 'size?': 'integer', 'etag?': 'string', 'last_modified?': 'string' }] } },
  },
});
