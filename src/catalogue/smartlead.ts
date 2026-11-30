import { defineProvider } from '../catalogue.js';

/** Smartlead, from its help center under https://helpcenter.smartlead.ai/en/articles/: the sign-in, the base, the rate
 * limits (68-how-to-get-started-with-the-smartlead-api) and webhook signing, which is off until turned on for each
 * webhook (470-secure-your-smartlead-webhooks-with-signing-hmac). No read names the account: a connection has no
 * account id. Its operations are documented at https://api.smartlead.ai/introduction and are not declared here. */
const help = 'https://helpcenter.smartlead.ai/en/articles';

export const smartlead = defineProvider({
  id: 'smartlead', name: 'Smartlead', docs: `${help}/68-how-to-get-started-with-the-smartlead-api`,
  categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'An admin API key, under Settings, then API Key Management, then Admin API Keys; on the Pro plan and higher, made by the account owner or an admin. An admin key reaches the whole account and every client under it; for one agency client, use that client\'s client-level key. A key has no scopes: it manages campaigns, leads, email accounts, warmup, analytics and webhooks, and campaigns send email.' }],
  auth: [{ kind: 'key', send: { query: { api_key: '{apiKey}' } } }],
  http: { baseUrl: 'https://server.smartlead.ai/api/v1', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/campaigns/' } },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
});
