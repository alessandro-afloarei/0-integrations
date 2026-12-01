import { defineProvider } from '../catalogue.js';

/** Frame.io (V4) on Adobe IMS: a user's OAuth 2 token, its credential made in the Adobe Developer Console; IMS scopes
 * are fixed. A record's `view_url`, an account's and a project's `image` and every `media_links` link are left out.
 * Adobe's developer terms could not be read. */
const ref = 'https://developer.frame.io/platform/v4/api-reference';
const ims = 'https://ims-na1.adobelogin.com/ims';
const folder = { id: 'string', 'name?': 'string', 'type?': 'string', 'parent_id?': 'string', 'project_id?': 'string',
  'restricted?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const file = { id: 'string', 'name?': 'string', 'type?': 'string', 'file_size?': 'integer', 'media_type?': 'string',
  'status?': 'string', 'parent_id?': 'string', 'updated_at?': 'string' } as const;
const accountId = { account_id: { in: 'path', type: 'string', required: true } } as const;
const inFolder = { ...accountId, folder_id: { in: 'path', type: 'string', required: true,
  description: 'A folder, or a project\'s `root_folder_id`.' } } as const;

export const frameio = defineProvider({
  id: 'frameio', name: 'Frame.io', docs: 'https://developer.frame.io/platform/v4/docs/guides/authentication/overview',
  categories: ['storage'],
  // A Web App credential's token and revoke requests carry "Authorization: Basic Base64(clientId:clientSecret)";
  // `offline_access` returns a refresh token.
  // https://developer.adobe.com/developer-console/docs/guides/authentication/UserAuthentication/ims
  auth: [{ kind: 'oauth2', authorizeUrl: `${ims}/authorize/v2`, tokenUrl: `${ims}/token/v3`, clientAuth: 'basicRaw',
    authorizeParams: { response_type: 'code' },
    help: 'Only an account administered in the Adobe Admin Console, or a Frame.io account switched to Adobe authentication, can connect. It acts as you, with everything your Frame.io roles and permissions allow, deleting and sharing included. Downloading a file also needs your permission to download it.' }],
  scopes: { default: ['openid', 'email', 'profile', 'offline_access', 'additional_info.roles'] },
  revoke: { url: `${ims}/revoke`, token: ['refresh', 'access'] },
  // A 429 is answered after at least a second's pause. Of a 5xx: "Clients should be wait a minimum of 30 seconds before
  // retrying the event", longer than any retry here, so a 5xx is reported, not retried.
  // https://developer.frame.io/platform/v4/docs/getting-started
  http: { baseUrl: 'https://api.frame.io/v4',
    retry: { unless: [{ status: 500 }, { status: 502 }, { status: 503 }, { status: 504 }] } },
  identify: { request: { path: '/me' }, id: 'data.id', name: ['data.name', 'data.email'] },
  // The next link keeps only its cursor, so no list declares a query parameter it would drop.
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  // `v0:{timestamp}:{body}` with HMAC-SHA256 in hex, prefixed `v0=`; the timestamp in seconds, within five minutes. The
  // payloads hold no delivery id. https://developer.frame.io/platform/v4/docs/guides/webhooks
  webhook: { kind: 'hmac', header: 'x-frameio-signature', prefix: 'v0=', signed: 'v0:{timestamp}:{body}',
    timestamp: { header: 'x-frameio-request-timestamp' } },
  operations: {
    // The accounts every other path names.
    'accounts.list': { docs: `${ref}/accounts/index`, path: '/accounts', paging: 'next', records: 'data',
      result: { data: [{ id: 'string', 'display_name?': 'string', 'storage_usage?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    // The projects whose root folders the folder paths start from.
    'projects.list': { docs: `${ref}/projects/account-projects-index`, path: '/accounts/{account_id}/projects', paging: 'next',
      records: 'data', params: accountId,
      result: { data: [{ id: 'string', 'name?': 'string', 'root_folder_id?': 'string', 'workspace_id?': 'string', 'status?': 'string',
        'storage?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'folders.list': { docs: `${ref}/folders/list`, path: '/accounts/{account_id}/folders/{folder_id}/folders', paging: 'next',
      records: 'data', params: inFolder, result: { data: [folder] } },
    // Adds a folder inside the folder named; no page says what a name already in use does.
    'folders.create': { docs: `${ref}/folders/create`, method: 'POST', kind: 'write', path: '/accounts/{account_id}/folders/{folder_id}/folders',
      params: { ...inFolder, data: { in: 'body', type: { 'name?': 'string' }, required: true } }, result: { data: folder } },
    'files.list': { docs: `${ref}/files/list`, path: '/accounts/{account_id}/folders/{folder_id}/files', paging: 'next',
      records: 'data', params: inFolder, result: { data: [file] } },
    'files.get': { docs: `${ref}/files/show`, path: '/accounts/{account_id}/files/{file_id}',
      params: { ...accountId, file_id: { in: 'path', type: 'string', required: true } }, result: { data: file } },
    // The same read, the call stating `include=media_links.original`: the original's `download_url` is one of the
    // "temporary signed URLs" (up to 24 hours, https://developer.frame.io/platform/v4/docs/resources/faq), fetched bare
    // and never handed over. A person who may not download the file: "this endpoint will respond with a `403 Forbidden`
    // error". A link set to null, as where watermarking is required for this user and the original's link does not
    // support it, is `link_missing`.
    'files.download': { docs: `${ref}/files/show`, path: '/accounts/{account_id}/files/{file_id}', result: 'bytes',
      link: 'data.media_links.original.download_url', params: { ...accountId, file_id: { in: 'path', type: 'string', required: true },
        include: { in: 'query', type: 'media_links.original', required: true, description: "Always `media_links.original`: it adds the original's download link." } } },
  },
});
