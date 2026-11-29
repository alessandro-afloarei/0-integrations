import { defineProvider } from '../catalogue.js';

/** OneDrive through Microsoft Graph on a person's delegated grant, on Microsoft's sign-in server as the `microsoft` entry
 * signs in. `Files.Read`, the narrowest read scope, reads the person's own files, and on a personal account the files
 * shared with them; it also reads every file's content, since no scope reads metadata alone. `User.Read` lets identify
 * read `/me`. Never `Files.ReadWrite`, which can also create sharing links. A download answers a 302 to a
 * preauthenticated URL on another host, which needs no Authorization header: the engine follows it carrying nothing the
 * call set, and never hands the link over. */
export const onedrive = defineProvider({
  id: 'onedrive', name: 'OneDrive',
  docs: 'https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference',
  categories: ['storage'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', authorizeParams: { response_type: 'code', response_mode: 'query' } }],
  scopes: { default: ['offline_access', 'User.Read', 'Files.Read'] },
  http: { baseUrl: 'https://graph.microsoft.com/v1.0' },
  // The address names the account; only the immutable id says who it is.
  identify: { request: { path: '/me', query: { $select: 'id,mail,userPrincipalName' } }, id: 'id',
    name: ['mail', 'userPrincipalName'], lowercase: true },
  operations: {
    'items.download': { docs: 'https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0',
      path: '/me/drive/items/{itemId}/content', params: { itemId: { in: 'path', type: 'string', required: true } }, result: 'bytes' },
  },
});
