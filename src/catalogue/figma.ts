import { defineProvider } from '../catalogue-helpers.js';
export const figma = defineProvider({
  id: 'figma', name: 'Figma', docs: 'https://developers.figma.com/docs/rest-api/oauth-apps/', categories: ['design'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true, help: 'For your own Figma account: generate it under Settings, then Security, with the current_user:read scope.' }],
  // The client's header, as https://developers.figma.com/docs/rest-api/oauth-apps/ gives it, read 2026-12-30:
  // concatenate your client ID and client secret with a colon […] Then, Base64 encode the resulting string
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.figma.com/oauth', tokenUrl: 'https://api.figma.com/v1/oauth/token', refreshUrl: 'https://api.figma.com/v1/oauth/refresh', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'x-figma-token' } }],
  scopes: { default: ['current_user:read'] },
  http: { baseUrl: 'https://api.figma.com/v1', retry: {} },
  identify: { request: { path: '/me' }, id: 'id' },
});
