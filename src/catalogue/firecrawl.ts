import { defineProvider } from '../catalogue-helpers.js';
export const firecrawl = defineProvider({
  id: 'firecrawl', name: 'Firecrawl',
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Firecrawl team, from the dashboard: Firecrawl asks an app where each person connects their own account to use OAuth.' }],
  docs: 'https://docs.firecrawl.dev/api-reference/v2-introduction',
  categories: ['search'],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://www.firecrawl.dev/api/oauth/authorize', tokenUrl: 'https://www.firecrawl.dev/api/oauth/token', clientAuth: 'none', authorizeParams: { response_type: 'code' } },
    // https://docs.firecrawl.dev/api-reference/endpoint/credit-usage
    { kind: 'key', identify: { request: { path: '/v2/team/credit-usage' } } },
  ],
  identify: { id: 'tokenAnswer.team_id' },
  scopes: { default: ['firecrawl:global', 'offline_access'] },
  revoke: { url: 'https://www.firecrawl.dev/api/oauth/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://api.firecrawl.dev', timeoutMs: 120000, retry: { defaultWaitMs: 60000 } },
});
