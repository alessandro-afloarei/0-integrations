import { bodyBool, bodyReq, defineProvider } from '../catalogue-helpers.js';
const ref = 'https://developers.line.biz/en/reference/messaging-api/';
// A push message takes one, for 24 hours; a repeat is answered with 409: https://developers.line.biz/en/docs/messaging-api/retrying-api-request/, read 2026-12-31.
const once = { name: 'x-line-retry-key', uuid: true } as const;
export const line = defineProvider({
  id: 'line', name: 'LINE', docs: `${ref}#get-bot-info`, categories: ['chat'],
  fields: [{ name: 'channelAccessToken', title: 'Channel access token', secret: true, help: 'The long-lived channel access token of your own LINE Official Account\'s channel, from its Messaging API tab in the LINE Developers Console. A channel has one: reissuing it invalidates the current one.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.line.me', retry: {} },
  identify: { request: { path: '/v2/bot/info' }, id: 'userId', name: ['displayName', 'basicId'] },
  paging: { next: { kind: 'cursor', next: 'next', send: { query: 'start' } } },
  webhook: { kind: 'hmac', header: 'x-line-signature', encoding: 'base64' },
  operations: {
    'messages.create': { docs: `${ref}#send-push-message`, method: 'POST', path: '/v2/bot/message/push', once, params: { to: bodyReq, messages: { in: 'body', type: ['unknown'], required: true }, notificationDisabled: bodyBool }, result: { 'sentMessages?': [{ id: 'unknown', 'quoteToken?': 'string' }] } },
    'followers.list': { docs: `${ref}#get-follower-ids`, path: '/v2/bot/followers/ids', paging: 'next', records: 'userIds', params: { limit: { in: 'query', type: 'number' } }, result: { userIds: ['string'], 'next?': 'string' } },
  },
});
