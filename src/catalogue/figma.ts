import { defineProvider } from '../catalogue-helpers.js';
export const figma = defineProvider({
  id: 'figma', name: 'Figma', docs: 'https://developers.figma.com/docs/rest-api/oauth-apps/', categories: ['design'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true, help: 'For your own Figma account: generate it under Settings, then Security, with the current_user:read scope.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.figma.com/oauth', tokenUrl: 'https://api.figma.com/v1/oauth/token', refreshUrl: 'https://api.figma.com/v1/oauth/refresh', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'x-figma-token' } }],
  scopes: { default: ['current_user:read'] },
  http: { baseUrl: 'https://api.figma.com/v1', retry: {} },
  identify: { request: { path: '/me' }, id: 'id' },
});
