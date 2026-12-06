import { defineProvider } from '../catalogue.js';
import { pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developer.gladly.com/rest/#operation';
const conversation = { id: 'string', customerId: 'string', inboxId: 'string', status: 'string', 'agentId?': 'string', createdAt: 'string', 'closedAt?': 'string' } as const;
const conversationId = { conversationId: pathStr } as const;
export const gladly = defineProvider({
  id: 'gladly', name: 'Gladly', docs: 'https://developer.gladly.com/rest/#section/Authentication', categories: ['support'],
  fields: [{ name: 'organization', title: 'Gladly organization', help: 'The first part of your Gladly address: example in https://example.gladly.com. A sandbox on gladly.qa cannot connect.' }, { name: 'email', title: 'Agent email', help: 'The email of the Gladly user the token belongs to.' }, { name: 'apiToken', title: 'API token', secret: true, help: "For your own Gladly account: Gladly's terms license the service for your own internal use. A token of a user with the API User permission, under More settings > API Tokens. It can make any API request without restriction, deleting customers and sending email and SMS included." }],
  auth: [{ kind: 'key', send: { basic: ['{email}', '{token}'] } }],
  http: { baseUrl: 'https://{organization}.gladly.com/api/v1', host: '*.gladly.com', retry: { defaultWaitMs: 1000 } },
  identify: { request: { path: '/organization' }, id: 'id', name: 'name' },
  errors: { detail: 'errors.0.code' },
  webhook: { kind: 'basic', deliveryId: { body: ['id'] } },
  operations: {
    'conversations.list': { docs: `${ref}/getConversations`, path: '/customers/{customerId}/conversations', params: { customerId: pathStr }, result: [conversation] },
    'conversations.get': { docs: `${ref}/getConversation`, path: '/conversations/{conversationId}', notFound: 'null', params: conversationId, result: conversation },
    'conversations.update': { docs: `${ref}/patchConversation`, method: 'PATCH', path: '/conversations/{conversationId}', params: { ...conversationId, assignee: { in: 'body', type: { inboxId: 'string', 'agentId?': 'string' }, description: 'The inbox, and the agent in it.' }, status: { in: 'body', type: { value: 'string', 'force?': 'boolean' }, description: 'value CLOSED or OPEN (the entry does not check it); force closes one still waiting for a reply.' } } },
    'conversationItems.list': { docs: `${ref}/getConversationItems`, path: '/conversations/{conversationId}/items', params: conversationId, result: [{ id: 'string', customerId: 'string', 'conversationId?': 'string', timestamp: 'string', 'initiator?': { 'id?': 'string', 'type?': 'string' }, content: 'unknown' }] },
    'replies.create': { docs: `${ref}/replyToMessage`, method: 'POST', path: '/conversation-items/{itemId}/reply', kind: 'write', params: { itemId: { in: 'path', type: 'string', required: true, description: 'The conversation item replied to.' }, content: { in: 'body', type: { type: 'string', body: 'string', 'bodyPlain?': 'string' }, required: true, description: 'type EMAIL, CHAT_MESSAGE, FACEBOOK_MESSAGE, INSTAGRAM_DIRECT, SMS or WHATSAPP; body the text (HTML for EMAIL).' } } },
    'notes.create': { docs: `${ref}/addNoteToConversation`, method: 'POST', path: '/conversations/{conversationId}/notes', params: { ...conversationId, content: { in: 'body', type: { body: 'string' }, required: true, description: 'body: plain text or rich content.' } } },
    'customers.search': { docs: `${ref}/findCustomers`, path: '/customer-profiles', params: { email: queryStr, phoneNumber: { in: 'query', type: 'string', description: 'E.164.' }, externalCustomerId: queryStr }, anyOf: [['email'], ['phoneNumber'], ['externalCustomerId']], result: [{ id: 'string', 'name?': 'string', 'emails?': [{ original: 'string', 'primary?': 'boolean' }], 'phones?': [{ original: 'string', 'primary?': 'boolean' }], 'createdAt?': 'string', 'updatedAt?': 'string' }] },
    'inboxes.list': { docs: `${ref}/getInboxes`, path: '/inboxes', result: [{ id: 'string', 'name?': 'string', 'disabled?': 'boolean' }] },
  },
});
