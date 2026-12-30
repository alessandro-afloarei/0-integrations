import { bodyBool, bodyReq, bodyStr, defineProvider, pathStr } from '../catalogue-helpers.js';
const conversation = { id: 'string', type: 'string', subject: 'string', status: 'string', 'status_category?': 'string', is_closed: 'boolean', 'created_at?': 'number', 'updated_at?': 'number' } as const;
const page = { limit: { in: 'query', type: 'integer', description: '50 by default, at most 100.' }, page_token: { in: 'query', type: 'string', description: 'The page_token of the last answer\'s _pagination.next link.' } } as const;
const pagination = { '_pagination?': { 'next?': 'string' } } as const;
const message = { id: 'string', 'type?': 'string', 'is_inbound?': 'boolean', 'created_at?': 'number', 'subject?': 'string', 'blurb?': 'string', 'body?': 'unknown' } as const;
const contact = { id: 'string', 'name?': 'string', 'description?': 'string', 'is_private?': 'boolean', 'handles?': [{ handle: 'string', source: 'string' }] } as const;
const conversationId = { conversation_id: pathStr } as const;
const channelId = { channel_id: pathStr } as const;
const addressed = { to: { in: 'body', type: ['string'] }, cc: { in: 'body', type: ['string'] }, bcc: { in: 'body', type: ['string'] }, subject: bodyStr, body: bodyReq } as const;
const recipients = { ...addressed, author_id: bodyStr } as const;
const ref = 'https://dev.frontapp.com/reference';
export const front = defineProvider({
  id: 'front', name: 'Front', docs: 'https://dev.frontapp.com/docs/oauth', categories: ['support', 'mail'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'For your own Front instance: an app for every Front customer connects with the OAuth 2 sign-in, as Front requires. An admin makes the token under Settings, Developers, API Tokens, with Access resources and the read, write and send permissions on the inboxes the app uses.' }],
  // The client's header, as https://dev.frontapp.com/docs/oauth.md gives it, read 2026-12-30:
  // your client ID and secret joined with a colon (:), then Base64 encoded
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.frontapp.com/oauth/authorize', tokenUrl: 'https://app.frontapp.com/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'Only a Front admin can authorize it.' }, { kind: 'key' }],
  scopes: { default: [] },
  revoke: { url: 'https://app.frontapp.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api2.frontapp.com', retry: {} },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' },
  webhook: { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', encoding: 'base64', timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' }, deliveryId: { body: ['payload.id'] }, challenge: { when: { path: 'type', equals: 'sync' }, echo: { header: 'x-front-challenge' }, text: true } },
  operations: {
    'conversations.list': { docs: `${ref}/list-conversations`, path: '/conversations', params: page, result: { ...pagination, _results: [conversation] } },
    'conversations.search': { docs: `${ref}/search-conversations`, path: '/conversations/search/{query}', params: { query: pathStr, ...page }, result: { ...pagination, '_total?': 'integer', _results: [conversation] } },
    'conversations.get': { docs: `${ref}/get-conversation-by-id`, path: '/conversations/{conversation_id}', notFound: 'null', params: { conversation_id: pathStr }, result: conversation },
    'inboxes.list': { docs: `${ref}/list-inboxes`, path: '/inboxes', result: { _results: [{ id: 'string', 'name?': 'string', 'is_private?': 'boolean', 'is_public?': 'boolean' }] } },
    'drafts.create': { docs: `${ref}/create-draft`, method: 'POST', path: '/channels/{channel_id}/drafts', params: { ...channelId, ...recipients, mode: { in: 'body', type: 'string', enum: ['private', 'shared'] } }, result: { id: 'string', 'type?': 'string', 'subject?': 'string', 'blurb?': 'string', 'draft_mode?': 'string', 'created_at?': 'number' } },
    'messages.create': { docs: `${ref}/create-message`, method: 'POST', path: '/channels/{channel_id}/messages', params: { ...channelId, ...recipients, sender_name: bodyStr, text: bodyStr }, anyOf: [['to'], ['cc'], ['bcc']] },
    'conversations.update': { docs: `${ref}/update-conversation`, method: 'PATCH', path: '/conversations/{conversation_id}', params: { ...conversationId, assignee_id: { in: 'body', type: 'string', nullable: true, description: 'A teammate\'s id; null unassigns.' }, inbox_id: { in: 'body', type: 'string', description: 'Moves the conversation to this inbox.' }, status: { in: 'body', type: 'string', enum: ['archived', 'open'], description: 'Give status or status_id, not both.' }, status_id: { in: 'body', type: 'string', description: 'A ticket status id (ticketing must be on); give status or status_id.' }, tag_ids: { in: 'body', type: ['string'], description: 'Every tag of the conversation: replaces its tags.' } } },
    'messages.list': { docs: `${ref}/list-conversation-messages`, path: '/conversations/{conversation_id}/messages', params: { ...conversationId, ...page }, result: { ...pagination, _results: [message] } },
    'replies.create': { docs: `${ref}/create-message-reply`, method: 'POST', path: '/conversations/{conversation_id}/messages', params: { ...conversationId, ...addressed, channel_id: { in: 'body', type: 'string', description: 'The channel to send from.' }, text: bodyStr, options: { in: 'body', type: { 'tag_ids?': ['string'], 'archive?': 'boolean' }, description: 'archive is true by default: the conversation is archived as the reply is sent.' } } },
    'comments.create': { docs: `${ref}/add-comment`, method: 'POST', path: '/conversations/{conversation_id}/comments', params: { ...conversationId, body: bodyReq, is_pinned: bodyBool }, result: { id: 'string', body: 'unknown', 'posted_at?': 'number', is_pinned: 'boolean' } },
    'contacts.list': { docs: `${ref}/list-contacts`, path: '/contacts', params: page, result: { ...pagination, _results: [contact] } },
  },
});
