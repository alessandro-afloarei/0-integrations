import { defineProvider } from '../catalogue.js';

/** Cloudinary: a product environment's key and secret as HTTP Basic (the root key has full administrative permissions).
 * Assets answer `url`, `secure_url` and `derived` links, none declared; OAuth 2 is in beta, its scope names not stated.
 * No upload: the pages put a REST upload's delivery type in the path or a form field; one sent as `upload` is public:
 * https://cloudinary.com/documentation/upload_parameters#delivery_types */
const ref = 'https://cloudinary.com/documentation/admin_api';
const hosts = ['api.cloudinary.com', 'api-eu.cloudinary.com', 'api-ap.cloudinary.com'] as const;
const asset = { asset_id: 'string', 'public_id?': 'string', 'resource_type?': 'string', 'type?': 'string', 'format?': 'string',
  'bytes?': 'integer', 'created_at?': 'string', 'asset_folder?': 'string' } as const;

export const cloudinary = defineProvider({
  id: 'cloudinary', name: 'Cloudinary', docs: `${ref}#overview`,
  categories: ['storage'],
  fields: [{ name: 'apiHost', title: 'Data center', choices: hosts, default: 'api.cloudinary.com',
    help: 'The US by default; an Enterprise account set up in the EU or Asia Pacific uses its own.' },
  { name: 'cloudName', title: 'Cloud name', help: 'The product environment\'s cloud name, on the API Keys page of the Console Settings.' },
  { name: 'apiKey', title: 'API key',
    help: 'A key of the product environment, not its root key (which has full administrative permissions). Custom roles are Enterprise only: there, give it one with only View all folders and assets and Create folders in all locations. On other plans the narrowest system role that creates folders is the legacy Editor ("All legacy Contributor permissions, plus moderate, delete, and download all assets, and create folders"), which also moves, renames and overwrites assets and changes their access control.' },
  { name: 'apiSecret', title: 'API secret', secret: true, help: 'The secret paired with that key.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', '{apiSecret}'] } }],
  // "420: Rate limited."; the reset header is "the time the hourly count will be reset", an HTTP-date. A reset more
  // than a minute away is reported with its wait, never slept on:
  // https://cloudinary.com/documentation/admin_api_overview#usage_limits
  http: { baseUrl: 'https://{apiHost}/v1_1/{cloudName}', host: hosts, retry: {},
    rateLimit: { when: [{ status: 420, wait: { header: 'x-featureratelimit-reset', unit: 'httpDate' } }] } },
  identify: { request: { path: '/config' } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'next_cursor' } } },
  operations: {
    'resources.list': { docs: `${ref}#get_resources`, path: '/resources/{resourceType}/{type}', paging: 'cursor', records: 'resources',
      params: { resourceType: { in: 'path', type: 'string', required: true, enum: ['image', 'raw', 'video'], description: '`video` also holds audio.' },
        type: { in: 'path', type: 'string', required: true, enum: ['upload', 'private', 'authenticated'], description: 'The delivery type.' },
        prefix: { in: 'query', type: 'string', description: 'Public ids starting with it, sorted by public id.' },
        max_results: { in: 'query', type: 'integer', description: 'Up to 500, 10 by default.' } },
      result: { resources: [asset] } },
    'resources.get': { docs: `${ref}#get_details_of_a_single_resource_by_asset_id`, path: '/resources/{assetId}',
      params: { assetId: { in: 'path', type: 'string', required: true, description: 'The immutable asset id.' } }, result: asset },
    // The root folders, at most 2000.
    'folders.list': { docs: `${ref}#get_root_folders`, path: '/folders',
      result: { folders: [{ 'external_id?': 'string', 'name?': 'string', 'path?': 'string' }], 'total_count?': 'integer' } },
    'usage.get': { docs: `${ref}#get_product_environment_usage_details`, path: '/usage',
      result: { 'plan?': 'string', 'last_updated?': 'string', 'storage?': { 'usage?': 'integer', 'limit?': 'integer' },
        'bandwidth?': { 'usage?': 'integer', 'limit?': 'integer' }, 'requests?': 'integer', 'resources?': 'integer',
        'derived_resources?': 'integer' } },
    // Adds an empty folder. No page says what a path already in use answers.
    'folders.create': { docs: `${ref}#create_folder`, method: 'POST', kind: 'write', path: '/folders/{folder}',
      params: { folder: { in: 'path', type: 'string', required: true, segments: true, description: 'The full path of the new folder, such as `product/test`.' } },
      result: { 'success?': 'boolean', 'path?': 'string', 'name?': 'string' } },
  },
});
