import { defineProvider } from '../catalogue-helpers.js';
export const discord = defineProvider({
  id: 'discord', name: 'Discord', docs: 'https://docs.discord.com/developers/reference', categories: ['chat'],
  fields: [{ name: 'botToken', title: 'Bot token', secret: true }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Bot {token}' } }],
  http: { baseUrl: 'https://discord.com/api/v10', headers: { 'content-type': 'application/json', 'user-agent': 'DiscordBot (https://www.npmjs.com/package/0-integrations, 0.19.0)' }, retry: { onlyStated: true, wait: { path: 'retry_after', unit: 's' } } },
  identify: { request: { path: '/users/@me' }, id: 'id', name: ['global_name', 'username'] },
  webhook: { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}{body}', timestamp: { header: 'x-signature-timestamp' }, challenge: { when: { path: 'type', equals: 1 }, echo: 'type' } },
});
