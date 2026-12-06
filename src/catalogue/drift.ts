import { defineProvider } from '../catalogue.js';
import { bodyReq, pathInt } from '../catalogue-helpers.js';
const ref = 'https://devdocs.drift.com/docs';
const conversation = { id: 'integer', 'status?': 'string', 'contactId?': 'integer', 'inboxId?': 'integer', 'participants?': ['integer'], 'createdAt?': 'integer', 'updatedAt?': 'integer' } as const;
const message = { id: 'integer', 'conversationId?': 'integer', 'type?': 'string', 'body?': 'unknown', 'author?': { 'id?': 'integer', 'type?': 'string', 'bot?': 'boolean' }, 'createdAt?': 'integer' } as const;
const conversationId = { conversationId: pathInt } as const;
export const drift = defineProvider({
  id: 'drift', name: 'Drift', docs: `${ref}/authentication-and-scopes`, categories: ['support'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true, help: "For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation_read and conversation_write scopes; the token reaches everything its scopes allow." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://dev.drift.com/authorize', tokenUrl: 'https://driftapi.com/oauth2/token', authorizeParams: { response_type: 'code' }, help: "An admin of the Drift organization connects it. It reaches everything the app's scopes allow, set on the app's OAuth & Permissions page." }, { kind: 'key', identify: { request: { base: 'list', path: '/conversations/list', query: { limit: '1' } } } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://driftapi.com', bases: { list: 'https://api.drift.com' }, retry: {} },
  identify: { id: 'tokenAnswer.orgId' },
  errors: { detail: 'error.type' },
  webhook: { kind: 'token', header: 'x-verification-token' },
  paging: { list: { kind: 'nextUrl', next: 'links.next' }, messages: { kind: 'cursor', next: 'pagination.next', send: { query: 'next' } } },
  operations: {
    'conversations.list': { docs: `${ref}/list-conversations`, base: 'list', path: '/conversations/list', paging: 'list', records: 'data', params: { limit: { in: 'query', type: 'integer', description: 'At most 100, 25 by default.' } }, result: { data: [conversation] } },
    'conversations.get': { docs: `${ref}/retrieve-a-conversation`, path: '/conversations/{conversationId}', notFound: 'null', params: conversationId, result: { data: conversation } },
    'conversations.create': { docs: `${ref}/creating-a-conversation`, method: 'POST', path: '/conversations/new', kind: 'write', params: { email: bodyReq, message: { in: 'body', type: { body: 'string' }, required: true, description: 'The first message, as HTML.' } }, result: conversation },
    'messages.list': { docs: `${ref}/retrieve-a-conversations-messages`, path: '/conversations/{conversationId}/messages', paging: 'messages', records: 'data.messages', params: conversationId, result: { data: { messages: [message] } } },
    'messages.create': { docs: `${ref}/creating-a-message`, method: 'POST', path: '/conversations/{conversationId}/messages', kind: 'write', params: { ...conversationId, type: { in: 'body', type: 'string', required: true, enum: ['chat', 'private_note'], description: 'chat is public; private_note keeps the message internal.' }, body: { in: 'body', type: 'string', description: 'HTML: <b>, <em> and <a> are kept.' } }, result: { data: { messages: [message] } } },
  },
});
