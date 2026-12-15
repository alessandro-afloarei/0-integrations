import { defineProvider } from '../catalogue-helpers.js';
export const microsoft = defineProvider({
  id: 'microsoft', name: 'Microsoft', docs: 'https://learn.microsoft.com/en-us/graph/auth-v2-user', categories: ['mail', 'calendar'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token', authorizeParams: { response_type: 'code', response_mode: 'query' } }],
  scopes: { default: ['offline_access', 'User.Read', 'Mail.Read', 'Calendars.Read'] },
  http: { baseUrl: 'https://graph.microsoft.com/v1.0', headers: { accept: 'application/json' }, retry: {} },
  errors: { detail: ['error.code', 'error.errors.0.reason', 'error.status'] },
  identify: { request: { path: '/me', query: { $select: 'id,mail,userPrincipalName' } }, id: 'id', name: ['mail', 'userPrincipalName'], lowercase: true },
  paging: { nextLink: { kind: 'nextUrl', next: '@odata.nextLink', pathPrefix: '/me/' } },
});
