import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://developer.frame.io/platform/v4/api-reference';
const ims = 'https://ims-na1.adobelogin.com/ims';
const folder = { id: 'string', 'name?': 'string', 'type?': 'string', 'parent_id?': 'string', 'project_id?': 'string', 'restricted?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const file = { id: 'string', 'name?': 'string', 'type?': 'string', 'file_size?': 'integer', 'media_type?': 'string', 'status?': 'string', 'parent_id?': 'string', 'updated_at?': 'string' } as const;
const accountId = { account_id: pathStr } as const;
const inFolder = { ...accountId, folder_id: { in: 'path', type: 'string', required: true, description: 'A folder, or a project\'s `root_folder_id`.' } } as const;
export const frameio = defineProvider({
  id: 'frameio', name: 'Frame.io', docs: 'https://developer.frame.io/platform/v4/docs/guides/authentication/overview', categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: `${ims}/authorize/v2`, tokenUrl: `${ims}/token/v3`, clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'Only an account administered in the Adobe Admin Console, or a Frame.io account switched to Adobe authentication, can connect. It acts as you, with everything your Frame.io roles and permissions allow, deleting and sharing included. Downloading a file also needs your permission to download it.' }],
  scopes: { default: ['openid', 'email', 'profile', 'offline_access', 'additional_info.roles'] },
  revoke: { url: `${ims}/revoke`, token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.frame.io/v4', retry: { unless: [{ status: 500 }, { status: 502 }, { status: 503 }, { status: 504 }] } },
  identify: { request: { path: '/me' }, id: 'data.id', name: ['data.name', 'data.email'] },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  webhook: { kind: 'hmac', header: 'x-frameio-signature', prefix: 'v0=', signed: 'v0:{timestamp}:{body}', timestamp: { header: 'x-frameio-request-timestamp' } },
  operations: {
    'accounts.list': { docs: `${ref}/accounts/index`, path: '/accounts', paging: 'next', records: 'data', result: { data: [{ id: 'string', 'display_name?': 'string', 'storage_usage?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'projects.list': { docs: `${ref}/projects/account-projects-index`, path: '/accounts/{account_id}/projects', paging: 'next', records: 'data', params: accountId, result: { data: [{ id: 'string', 'name?': 'string', 'root_folder_id?': 'string', 'workspace_id?': 'string', 'status?': 'string', 'storage?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'folders.list': { docs: `${ref}/folders/list`, path: '/accounts/{account_id}/folders/{folder_id}/folders', paging: 'next', records: 'data', params: inFolder, result: { data: [folder] } },
    'folders.create': { docs: `${ref}/folders/create`, method: 'POST', kind: 'write', path: '/accounts/{account_id}/folders/{folder_id}/folders', params: { ...inFolder, data: { in: 'body', type: { 'name?': 'string' }, required: true } }, result: { data: folder } },
    'files.list': { docs: `${ref}/files/list`, path: '/accounts/{account_id}/folders/{folder_id}/files', paging: 'next', records: 'data', params: inFolder, result: { data: [file] } },
    'files.get': { docs: `${ref}/files/show`, path: '/accounts/{account_id}/files/{file_id}', params: { ...accountId, file_id: pathStr }, result: { data: file } },
    'files.download': { docs: `${ref}/files/show`, path: '/accounts/{account_id}/files/{file_id}', result: 'bytes', link: 'data.media_links.original.download_url', params: { ...accountId, file_id: pathStr, include: { in: 'query', type: 'media_links.original', required: true, description: "Always `media_links.original`: it adds the original's download link." } } },
  },
});
