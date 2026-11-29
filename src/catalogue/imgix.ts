import { defineProvider } from '../catalogue.js';

/** imgix: a Management API key as a Bearer token on one Source of the account; reads only (asset details: Enterprise).
 * No upload: a file lands in the bucket the Source reads and is served unsigned unless the Source has Secure URL on.
 * Left out: `video_playback_url`, tags, colours, custom fields, and every Source read (it holds the signing token).
 * https://docs.imgix.com/en-US/getting-started/setup/securing-assets */
const ref = 'https://docs.imgix.com/en-US/apis/management/assets';
const asset = { data: { id: 'string', 'attributes?': { 'origin_path?': 'string', 'name?': 'string', 'content_type?': 'string',
  'file_size?': 'integer', 'media_kind?': 'string', 'date_created?': 'integer', 'date_modified?': 'integer' } } } as const;

export const imgix = defineProvider({
  id: 'imgix', name: 'imgix', docs: 'https://docs.imgix.com/en-US/apis/management/overview',
  categories: ['storage'],
  fields: [{ name: 'sourceId', title: 'Source ID', help: 'The 24-character ID at the end of the Source\'s address in the dashboard.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'A key from the dashboard\'s API Keys with only the Asset Manager Browse permission. Asset details need an Enterprise plan.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Bearer {apiKey}' } }],
  // Every call is on the connection's Source, as the assets page's endpoint table lists them (its samples read assets
  // at `/api/v1/assets/{source_id}` too). Every request sends JSON:API's media type. A 429 rejects new requests until
  // the limit, counted per second, subsides.
  http: { baseUrl: 'https://api.imgix.com/api/v1/sources/{sourceId}',
    headers: { accept: 'application/vnd.api+json', 'content-type': 'application/vnd.api+json' }, retry: {} },
  errors: { detail: 'errors.0.title' },
  identify: { request: { path: '/assets', query: { 'page[limit]': '1' } } },
  paging: { cursor: { kind: 'cursor', next: 'cursor.next', more: 'cursor.hasMore', send: { query: 'page[cursor]' } } },
  operations: {
    'assets.list': { docs: ref, path: '/assets', paging: 'cursor', records: 'data',
      params: { 'page[limit]': { in: 'query', type: 'integer', description: 'At most 1,000.' },
        sort: { in: 'query', type: 'string', enum: ['date_created', '-date_created', 'date_modified', '-date_modified', 'file_size', '-file_size'] } },
      result: { data: [asset.data] } },
    'assets.get': { docs: ref, path: '/assets/{originPath}',
      params: { originPath: { in: 'path', type: 'string', required: true, segments: true,
        description: "The asset's path in the Source, its folders split by `/`." } }, result: asset },
  },
});
