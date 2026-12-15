import { defineProvider } from '../catalogue-helpers.js';
export const apollo = defineProvider({
  id: 'apollo', name: 'Apollo',
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Apollo account: a master API key, or a key given api/v1/users/api_profile, which sign-in calls, and every endpoint your app calls.' }],
  docs: 'https://docs.apollo.io/reference/authentication',
  categories: ['sales'],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://api.apollo.io/api/v1', retry: { defaultWaitMs: 60000 } },
  errors: { detail: 'error_details.code' },
  identify: { request: { path: '/users/api_profile' } },
});
