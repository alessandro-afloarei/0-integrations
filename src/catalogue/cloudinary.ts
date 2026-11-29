import { defineProvider } from '../catalogue.js';

/** Cloudinary: a product environment's API key and secret as HTTP Basic (https://cloudinary.com/documentation/admin_api#overview).
 * The environment's root key has full administrative permissions; another key does what its role allows. Assets answer
 * `url` and `secure_url` (the delivery links, public for the `upload` type), `derived` assets, an upload `eager`,
 * `signature` and `api_key`: none is declared. OAuth 2 is in beta, its scope names not stated. */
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
    help: 'A key of the product environment (not its root key, which has full administrative permissions) whose role holds only what the app does, such as View all folders and assets, Create folders in all locations and Upload assets.' },
  { name: 'apiSecret', title: 'API secret', secret: true, help: 'The secret paired with that key.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', '{apiSecret}'] } }],
  http: { baseUrl: 'https://{apiHost}/v1_1/{cloudName}', host: hosts },
  identify: { request: { path: '/config' }, name: 'cloud_name' },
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
    // Adds an asset Cloudinary fetches from the address given, as given (credentials in the URL included). With no public
    // id it gets a random one; with `overwrite: false` an asset already at its id answers at once, unchanged.
    // `authenticated` keeps the original and its derived versions behind signed URLs (`upload`, the default, is public).
    // What the call sends wins over an upload preset's; the rest comes from the account's default preset:
    // https://cloudinary.com/documentation/upload_presets#upload_preset_precedence
    'resources.create': { docs: 'https://cloudinary.com/documentation/image_upload_api_reference#upload', method: 'POST', kind: 'write',
      path: '/{resourceType}/upload',
      params: { resourceType: { in: 'path', type: 'string', required: true, enum: ['image', 'raw', 'video', 'auto'] },
        file: { in: 'form', type: 'string', required: true, description: 'The http or https address of the file, which Cloudinary fetches.' },
        overwrite: { in: 'form', type: false, required: true, description: 'An asset already at the same public id is never replaced.' },
        type: { in: 'form', type: 'authenticated', required: true, description: 'The original and its derived versions are reached only through signed URLs.' },
        asset_folder: { in: 'form', type: 'string', description: 'The folder to place it in, the root by default.' } },
      result: asset },
  },
});
