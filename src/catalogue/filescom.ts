import { defineProvider } from '../catalogue.js';

/** Files.com on the site's own host, with an API key. A Files Only key works on files and folders alone, and a path
 * restriction keeps it to one folder; a site-wide Full Access key acts as a Site Administrator
 * (https://www.files.com/docs/security/authentication-and-credentials/api-keys). The answers' `download_uri`,
 * `direct_connection_info` (its `direct_uri` and `ca_pem`), previews and custom metadata are left out. */
const ref = 'https://developers.files.com/rest/files/files/';
const path = { path: { in: 'path', type: 'string', required: true, segments: true,
  description: 'The path, its folders split by `/`, with no `/` at either end.' } } as const;
const file = { path: 'string', 'display_name?': 'string', 'type?': 'string', 'size?': 'integer', 'mtime?': 'string',
  'created_at?': 'string', 'sha256?': 'string', 'mime_type?': 'string' } as const;

export const filescom = defineProvider({
  id: 'filescom', name: 'Files.com', docs: 'https://developers.files.com/rest/overview/authentication/',
  categories: ['storage'],
  fields: [{ name: 'subdomain', title: 'Site subdomain', help: 'The first part of your site address: <subdomain>.files.com.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'A Files Only key, restricted to one folder where the app needs no more. A site-wide Full Access key acts as a Site Administrator.' }],
  auth: [{ kind: 'key', send: { header: 'x-filesapi-key' } }],
  // https://developers.files.com/rest/overview/errors/ (the error's `type`, and a 429 to slow down on)
  http: { baseUrl: 'https://{subdomain}.files.com/api/rest/v1', host: '*.files.com', retry: {} },
  errors: { detail: 'type' },
  // https://developers.files.com/rest/resources/developers/api-keys/: the key's own record names its site. Its `key`,
  // `aws_access_key_id` and `aws_secret_key`, the key itself, are left out.
  identify: { request: { path: '/api_key' }, id: 'site_id', name: 'site_name' },
  operations: {
    'files.get': { docs: ref, path: '/file_actions/metadata/{path}', params: path, result: file },
    // Adds a folder at the path. No page says what a path already in use does.
    'folders.create': { docs: ref, method: 'POST', kind: 'write', path: '/folders/{path}',
      params: { ...path, mkdir_parents: { in: 'body', type: 'boolean', description: 'Whether missing parent folders are created.' },
        provided_mtime: { in: 'body', type: 'string', description: 'The modification time to keep, as ISO 8601.' } },
      result: file },
    // A folder's own webhook can be set to fire "When a file is downloaded from your folder":
    // https://www.files.com/docs/automation-and-flow/outbound-webhooks/folder-webhooks
    'files.download': { docs: ref, path: '/file_contents/{path}', params: path, result: 'bytes' },
  },
});
