import { defineProvider } from '../catalogue-helpers.js';
export const unipile = defineProvider({
  id: 'unipile', name: 'Unipile',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  docs: 'https://developer.unipile.com/v2.0/docs/api-keys',
  categories: ['mail', 'calendar'],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  // https://developer.unipile.com/v2.0/reference/listaccounts. The key belongs to the application, not its first account.
  identify: { request: { path: '/accounts/', query: { limit: '1' } } },
  http: { baseUrl: 'https://api.unipile.com/v2', headers: { accept: 'application/json' }, retry: { onlyStated: true } },
  errors: { detail: 'type' },
});
