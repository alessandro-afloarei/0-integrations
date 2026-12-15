import { defineProvider } from '../catalogue-helpers.js';
export const lusha = defineProvider({
  id: 'lusha', name: 'Lusha',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  docs: 'https://docs.lusha.com/authentication',
  categories: ['sales'],
  auth: [{ kind: 'key', send: { header: 'api_key' } }],
  http: { baseUrl: 'https://api.lusha.com', retry: { defaultWaitMs: 60000 } },
  errors: { rules: [{ when: { path: 'message', startsWith: 'V3 API access is not enabled' }, code: 'request_failed', detail: 'v3_not_enabled' }] },
  identify: { request: { path: '/v3/account/usage' } },
});
