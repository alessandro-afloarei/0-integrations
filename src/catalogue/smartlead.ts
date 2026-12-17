import { defineProvider } from '../catalogue-helpers.js';
const help = 'https://helpcenter.smartlead.ai/en/articles';
export const smartlead = defineProvider({
  id: 'smartlead', name: 'Smartlead', docs: `${help}/68-how-to-get-started-with-the-smartlead-api`, categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An admin API key, under Settings, then API Key Management, then Admin API Keys; on the Pro plan and higher, made by the account owner or an admin. An admin key reaches the whole account and every client under it; for one agency client, use that client\'s client-level key. A key has no scopes: it manages campaigns, leads, email accounts, warmup, analytics and webhooks, and campaigns send email.' }],
  auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }],
  http: { baseUrl: 'https://server.smartlead.ai/api/v1', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/campaigns/' } },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
});
