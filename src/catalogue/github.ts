import { defineProvider } from '../catalogue-helpers.js';
export const github = defineProvider({
  id: 'github', name: 'GitHub',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  docs: 'https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api',
  categories: ['code'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://github.com/login/oauth/authorize', tokenUrl: 'https://github.com/login/oauth/access_token', authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  scopes: { default: [] },
  revoke: { client: { url: 'https://api.github.com/applications/{clientId}/token', method: 'DELETE', token: 'access', body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://api.github.com', headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2026-03-10', 'user-agent': '0-integrations' }, retry: { onlyStated: true }, rateLimit: { defaultWaitMs: 60000, when: [{ status: 403, header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } }, { status: 429, header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } }, { status: 429 }, { status: 403, header: 'retry-after' }, { status: 403, path: 'message', contains: 'rate limit' }] } },
  identify: { request: { path: '/user' }, id: 'id', name: 'login' },
});
