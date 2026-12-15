import { defineProvider } from '../catalogue-helpers.js';
export const trello = defineProvider({
  id: 'trello', name: 'Trello', docs: 'https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-confidential-client-usage/', categories: ['tasks'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.atlassian.com/authorize', tokenUrl: 'https://auth.atlassian.com/oauth/token', json: true, authorizeParams: { prompt: 'consent', response_type: 'code' } }, { kind: 'key', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiToken', title: 'Token', secret: true }], send: { header: 'authorization', value: 'OAuth oauth_consumer_key="{apiKey}", oauth_token="{apiToken}"' } }],
  scopes: { default: ['read:member:trello', 'offline_access'] },
  revoke: { client: { url: 'https://auth.atlassian.com/oauth/revoke', token: ['refresh', 'access'], body: { token: '{token}' }, clientAuth: 'basic' } },
  http: { baseUrl: 'https://api.trello.com/1', retry: { defaultWaitMs: 10000 } },
  identify: { request: { path: '/members/me' }, id: 'id', name: ['fullName', 'username'] },
});
