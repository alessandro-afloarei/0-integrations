import { defineProvider } from '../catalogue-helpers.js';
const ref = 'https://docs.imgix.com/en-US/apis/management/assets';
const asset = { data: { id: 'string', 'attributes?': { 'origin_path?': 'string', 'name?': 'string', 'content_type?': 'string', 'file_size?': 'integer', 'media_kind?': 'string', 'date_created?': 'integer', 'date_modified?': 'integer' } } } as const;
export const imgix = defineProvider({
  id: 'imgix', name: 'imgix', docs: 'https://docs.imgix.com/en-US/apis/management/overview', categories: ['storage'],
  fields: [{ name: 'sourceId', title: 'Source ID', help: 'The 24-character ID at the end of the Source\'s address in the dashboard.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'A key from the dashboard\'s API Keys with only the Asset Manager Browse permission. Asset details need an Enterprise plan.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Bearer {apiKey}' } }],
  http: { baseUrl: 'https://api.imgix.com/api/v1/sources/{sourceId}', headers: { accept: 'application/vnd.api+json', 'content-type': 'application/vnd.api+json' }, retry: {} },
  errors: { detail: 'errors.0.title' },
  identify: { request: { path: '/assets', query: { 'page[limit]': '1' } } },
  paging: { cursor: { kind: 'cursor', next: 'cursor.next', more: 'cursor.hasMore', send: { query: 'page[cursor]' } } },
  operations: {
    'assets.list': { docs: ref, path: '/assets', paging: 'cursor', records: 'data', params: { 'page[limit]': { in: 'query', type: 'integer', description: 'At most 1,000.' }, sort: { in: 'query', type: 'string', enum: ['date_created', '-date_created', 'date_modified', '-date_modified', 'file_size', '-file_size'] } }, result: { data: [asset.data] } },
    'assets.get': { docs: ref, path: '/assets/{originPath}', params: { originPath: { in: 'path', type: 'string', required: true, segments: true, description: "The asset's path in the Source, its folders split by `/`." } }, result: asset },
  },
});
