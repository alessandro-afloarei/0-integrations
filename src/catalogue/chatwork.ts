import { defineProvider, pathInt } from '../catalogue-helpers.js';
const ref = 'https://developer.chatwork.com/reference';
export const chatwork = defineProvider({
  id: 'chatwork', name: 'Chatwork', docs: 'https://developer.chatwork.com/docs/endpoints', categories: ['chat'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'For your own account: Chatwork\'s API terms forbid letting a third party use your token, so an app for other people connects with the OAuth 2 sign-in.' }],
  // The client's header, as https://developer.chatwork.com/docs/oauth.md gives it, read 2026-12-30:
  // それらをコロン`:`で結合した文字列をBase64でエンコードしてください
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.chatwork.com/packages/oauth2/login.php', tokenUrl: 'https://oauth.chatwork.com/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'x-chatworktoken' } }],
  scopes: { default: ['users.profile.me:read', 'rooms.info:read', 'rooms.messages:read', 'contacts.all:read', 'rooms.messages:write', 'offline_access'] },
  http: { baseUrl: 'https://api.chatwork.com/v2', retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  identify: { request: { path: '/me' }, id: 'account_id', name: ['name', 'login_mail'] },
  webhook: { kind: 'hmac', header: 'x-chatworkwebhooksignature', encoding: 'base64', secret: 'base64' },
  operations: {
    'rooms.list': { docs: `${ref}/get-rooms`, path: '/rooms', result: [{ room_id: 'integer', name: 'string', type: 'string', last_update_time: 'integer' }] },
    'messages.list': { docs: `${ref}/get-rooms-room_id-messages`, path: '/rooms/{room_id}/messages', params: { room_id: pathInt, force: { in: 'query', type: '1', required: true, description: 'Always 1: the latest messages, up to 100. 0, the default, answers only those new since the last read.' } }, noContent: 'null', result: [{ message_id: 'string', account: { account_id: 'integer', name: 'string' }, body: 'string', send_time: 'integer', update_time: 'integer' }] },
    'messages.create': { docs: `${ref}/post-rooms-room_id-messages`, method: 'POST', path: '/rooms/{room_id}/messages', params: { room_id: pathInt, body: { in: 'form', type: 'string', required: true }, self_unread: { in: 'form', type: 'integer', description: '1 leaves the message unread for you; 0, the default, marks it read.' } }, result: { message_id: 'string' } },
    'contacts.list': { docs: `${ref}/get-contacts`, path: '/contacts', noContent: 'null', result: [{ account_id: 'integer', room_id: 'integer', name: 'string', chatwork_id: 'string', organization_id: 'integer', organization_name: 'string', department: 'string' }] },
  },
});
