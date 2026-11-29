import { defineProvider } from '../catalogue.js';

/** imgix: a Management API key as a Bearer token (https://docs.imgix.com/en-US/apis/management/overview), on one Source
 * of the account. Asset details are an Enterprise feature. Asset Manager Browse lists and gets every asset; Asset Manager
 * Edit also uploads and edits metadata; neither purges, publishes or overwrites. An asset's `video_playback_url`, tags,
 * colours and custom fields are left out, and so is every Source read, which holds the Source's signing token. */
const ref = 'https://docs.imgix.com/en-US/apis/management/assets';
const asset = { data: { id: 'string', 'attributes?': { 'origin_path?': 'string', 'name?': 'string', 'content_type?': 'string',
  'file_size?': 'integer', 'media_kind?': 'string', 'date_created?': 'integer', 'date_modified?': 'integer' } } } as const;
const originPath = { originPath: { in: 'path', type: 'string', required: true, segments: true,
  description: "The asset's path in the Source, its folders split by `/`." } } as const;

export const imgix = defineProvider({
  id: 'imgix', name: 'imgix', docs: 'https://docs.imgix.com/en-US/apis/management/overview',
  categories: ['storage'],
  fields: [{ name: 'sourceId', title: 'Source ID', help: 'The 24-character ID at the end of the Source\'s address in the dashboard.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'A key from the dashboard\'s API Keys with only Asset Manager Browse, or Asset Manager Edit to upload (it also edits metadata). Asset details need an Enterprise plan.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Bearer {apiKey}' } }],
  // Every call is on the connection's Source, as the assets page's endpoint table lists them (its samples read assets
  // at `/api/v1/assets/{source_id}` too). Every request sends JSON:API's media type; an upload's own file type replaces
  // it. A 429 rejects new requests until the limit, counted per second, subsides.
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
    'assets.get': { docs: ref, path: '/assets/{originPath}', params: originPath, result: asset },
    // Adds a file to the Source's own bucket: "Uploading to a path that already exists at your Origin will return a 409
    // Conflict error", and overwriting asks for `overwrite=true`, which the entry never sends. The Source needs its
    // upload credentials set; a file over 30 MB is refused.
    'assets.create': { docs: ref, method: 'POST', kind: 'write', path: '/upload/{originPath}',
      params: { ...originPath, file: { in: 'body', type: 'bytes', required: true, description: "The file's bytes; its type is the Blob's." } },
      result: asset },
  },
});
