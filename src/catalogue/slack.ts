import { defineProvider } from '../catalogue.js';
import { bodyBool, bodyReq, queryBool, queryInt } from '../catalogue-helpers.js';
export const slack = defineProvider({
  id: 'slack', name: 'Slack', docs: 'https://docs.slack.dev/authentication/installing-with-oauth', categories: ['chat'],
  fields: [{ name: 'domain', title: 'Slack instance', choices: ['slack.com', 'slack-gov.com'], default: 'slack.com', help: 'slack.com, or slack-gov.com for GovSlack, an instance of Slack designed for U.S. public sector use, whose app is registered apart on api.slack-gov.com.', app: true }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{domain}/oauth/v2/authorize', tokenUrl: 'https://{domain}/api/oauth.v2.access', pkce: false, scopeSeparator: ',', tokenTypes: ['bot'], failed: { path: 'ok', equals: false } }],
  scopes: { default: ['chat:write', 'chat:write.public', 'channels:read', 'groups:read'] },
  revoke: { request: { path: '/auth.revoke' } },
  http: { baseUrl: 'https://{domain}/api', host: ['slack.com', 'slack-gov.com'], timeoutMs: 15000, retry: {} },
  errors: { detail: 'error', failed: { path: 'ok', equals: false }, revoked: ['invalid_auth', 'token_revoked', 'account_inactive', 'invalid_refresh_token', 'invalid_grant', 'not_authed'] },
  identify: { id: ['tokenAnswer.team.id', 'tokenAnswer.enterprise.id'], name: ['tokenAnswer.team.name', 'tokenAnswer.enterprise.name'] },
  save: { botUserId: 'tokenAnswer.bot_user_id' },
  paging: { cursor: { kind: 'cursor', next: 'response_metadata.next_cursor', send: { query: 'cursor' } } },
  operations: {
    'conversations.list': {
      docs: 'https://docs.slack.dev/reference/methods/conversations.list/', path: '/conversations.list', paging: 'cursor', records: 'channels',
      params: { types: { in: 'query', type: 'string', description: 'Comma-separated channel types, e.g. public_channel,private_channel.' },
        exclude_archived: queryBool, limit: queryInt },
      result: { channels: [{ id: 'string', name: 'string', 'is_private?': 'boolean' }] },
    },
    'chat.postMessage': {
      docs: 'https://docs.slack.dev/reference/methods/chat.postMessage/', path: '/chat.postMessage', method: 'POST', kind: 'write',
      params: { channel: bodyReq, text: bodyReq, blocks: { in: 'body', type: ['unknown'] }, unfurl_links: bodyBool, unfurl_media: bodyBool },
      result: { ts: 'string' },
    },
  },
  // The Events API assigns one globally unique event_id across retries: https://docs.slack.dev/apis/events-api/
  webhook: { kind: 'hmac', header: 'x-slack-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=', timestamp: { header: 'x-slack-request-timestamp' },
    deliveryId: { body: ['event_id'] }, challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } },
});
