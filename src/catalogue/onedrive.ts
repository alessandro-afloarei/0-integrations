import { defineProvider } from '../catalogue.js';

/** OneDrive through Microsoft Graph on a person's delegated grant, on Microsoft's sign-in server as the `microsoft`
 * entry signs in. `Files.Read` is the narrowest read scope (no scope reads metadata alone); `User.Read` lets identify
 * read `/me`. Never `Files.ReadWrite`, which can also create sharing links. */
const graph = 'https://learn.microsoft.com/en-us/graph/api';
const itemId = { itemId: { in: 'path', type: 'string', required: true, description: "A file's or folder's id, as an item's `id` answers it." } } as const;
/** A file or folder: its hashes, its people and every link (`@microsoft.graph.downloadUrl`, `webUrl`) are left out. */
const item = { id: 'string', 'name?': 'string', 'size?': 'integer', 'createdDateTime?': 'string', 'lastModifiedDateTime?': 'string',
  'parentReference?': { 'id?': 'string', 'driveId?': 'string' }, 'file?': { 'mimeType?': 'string' }, 'folder?': { 'childCount?': 'integer' } } as const;
export const onedrive = defineProvider({
  id: 'onedrive', name: 'OneDrive',
  docs: 'https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', authorizeParams: { response_type: 'code', response_mode: 'query' },
    help: 'It can read all your OneDrive files, their contents included, and on a personal Microsoft account the files shared with you too.' }],
  scopes: { default: ['offline_access', 'User.Read', 'Files.Read'] },
  // No revoke: it signs in through Microsoft Entra, where deleting one app's grant (DELETE /oAuth2PermissionGrants/{id}) needs a Microsoft Entra role, as the `microsoft` entry says: https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference
  http: { baseUrl: 'https://graph.microsoft.com/v1.0' },
  // The address names the account; only the immutable id says who it is.
  identify: { request: { path: '/me', query: { $select: 'id,mail,userPrincipalName' } }, id: 'id',
    name: ['mail', 'userPrincipalName'], lowercase: true },
  // A collection past its page size carries `@odata.nextLink`, the next page's URL:
  // https://learn.microsoft.com/en-us/graph/paging
  paging: { nextLink: { kind: 'nextUrl', next: '@odata.nextLink', pathPrefix: '/me/' } },
  operations: {
    // A drive's `owner` and `webUrl` are left out.
    'drives.list': { docs: `${graph}/drive-list?view=graph-rest-1.0`, path: '/me/drives', paging: 'nextLink', records: 'value',
      result: { value: [{ id: 'string', 'name?': 'string', 'driveType?': 'string', 'createdDateTime?': 'string', 'lastModifiedDateTime?': 'string',
        'quota?': { 'total?': 'integer', 'used?': 'integer', 'remaining?': 'integer', 'state?': 'string' } }] } },
    'items.list': { docs: `${graph}/driveitem-list-children?view=graph-rest-1.0`, path: '/me/drive/items/{itemId}/children',
      paging: 'nextLink', records: 'value', params: itemId, result: { value: [item] } },
    'items.get': { docs: `${graph}/driveitem-get?view=graph-rest-1.0`, path: '/me/drive/items/{itemId}', params: itemId, result: item },
    'versions.list': { docs: `${graph}/driveitem-list-versions?view=graph-rest-1.0`, path: '/me/drive/items/{itemId}/versions', params: itemId,
      result: { value: [{ id: 'string', 'lastModifiedDateTime?': 'string', 'size?': 'integer' }] } },
    // A download answers a 302 to a preauthenticated URL on another host, which needs no Authorization header: the
    // engine follows it carrying nothing the call set, and never hands the link over.
    'items.download': { docs: 'https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0',
      path: '/me/drive/items/{itemId}/content', params: { itemId: { in: 'path', type: 'string', required: true } }, result: 'bytes' },
  },
});
