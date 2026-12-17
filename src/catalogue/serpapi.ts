import { defineProvider } from '../catalogue-helpers.js';
export const serpapi = defineProvider({
  id: 'serpapi', name: 'SerpApi', docs: 'https://serpapi.com/account-api', categories: ['search'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key', send: { query: { api_key: '{token}' } } }],
  http: { baseUrl: 'https://serpapi.com', retry: {} },
  identify: { request: { path: '/account' }, id: 'account_id', name: 'account_email' },
});
