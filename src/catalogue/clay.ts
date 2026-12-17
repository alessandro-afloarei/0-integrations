import { defineProvider } from '../catalogue-helpers.js';
export const clay = defineProvider({
  id: 'clay', name: 'Clay', docs: 'https://developers.clay.com/public-api/authentication', categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Create it in Clay under API and CLI, then API keys. It acts as you in your workspace; searches count against the workspace\'s search limits.' }],
  auth: [{ kind: 'key', send: { header: 'clay-api-key' } }],
  http: { baseUrl: 'https://api.clay.com/public/v0', retry: {} },
  identify: { request: { path: '/me' }, id: 'user.id', name: ['user.name', 'user.email'] },
  webhook: { kind: 'hmac', header: 'x-clay-signature', prefix: 'sha256=' },
});
