import { defineProvider } from '../catalogue-helpers.js';
export const attio = defineProvider({
  id: 'attio', name: 'Attio',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  docs: 'https://docs.attio.com/rest-api/guides/authentication',
  categories: ['crm'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.attio.com/authorize', tokenUrl: 'https://app.attio.com/oauth/token', authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  scopes: { default: [] },
  revoke: { url: 'https://app.attio.com/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.attio.com/v2', retry: {} },
  identify: { request: { path: '/self' }, id: 'workspace_id', name: 'workspace_name', rejectWhen: [{ path: 'active', equals: false, detail: 'token_inactive' }, { status: 400 }] },
});
