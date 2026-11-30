import { defineProvider } from '../catalogue.js';

/** Gladly: an API user's email and API token as Basic, on the organization's own host; 10 requests a second per
 * organization, shared by all its tokens, then a 429 (back off, the page says). Lists answer one page: at most 100
 * conversations, 1000 items or 50 customers. No API call starts a conversation. The webhook sends the user and
 * password set on it, and the event's id in the body; a failed delivery is sent again up to 4 times. */
const ref = 'https://developer.gladly.com/rest/#operation';
const conversation = { id: 'string', customerId: 'string', inboxId: 'string', status: 'string', 'agentId?': 'string',
  createdAt: 'string', 'closedAt?': 'string' } as const;
const conversationId = { conversationId: { in: 'path', type: 'string', required: true } } as const;

export const gladly = defineProvider({
  id: 'gladly', name: 'Gladly', docs: 'https://developer.gladly.com/rest/#section/Authentication',
  categories: ['support'],
  fields: [{ name: 'organization', title: 'Gladly organization',
    help: 'The first part of your Gladly address: example in https://example.gladly.com. A sandbox on gladly.qa cannot connect.' },
  { name: 'email', title: 'Agent email', help: 'The email of the Gladly user the token belongs to.' },
  { name: 'apiToken', title: 'API token', secret: true,
    help: "For your own Gladly account: Gladly's terms license the service for your own internal use. A token of a user with the API User permission, under More settings > API Tokens. It can make any API request without restriction, deleting customers and sending email and SMS included." }],
  auth: [{ kind: 'key', send: { basic: ['{email}', '{token}'] } }],
  http: { baseUrl: 'https://{organization}.gladly.com/api/v1', host: '*.gladly.com', retry: { defaultWaitMs: 1_000 } },
  identify: { request: { path: '/organization' }, id: 'id', name: 'name' },
  errors: { detail: 'errors.0.code' },
  webhook: { kind: 'basic', deliveryId: { body: ['id'] } },
  operations: {
    'conversations.list': { docs: `${ref}/getConversations`, path: '/customers/{customerId}/conversations',
      params: { customerId: { in: 'path', type: 'string', required: true } }, result: [conversation] },
    'conversations.get': { docs: `${ref}/getConversation`, path: '/conversations/{conversationId}', notFound: 'null',
      params: conversationId, result: conversation },
    'conversations.update': { docs: `${ref}/patchConversation`, method: 'PATCH', path: '/conversations/{conversationId}',
      params: { ...conversationId,
        assignee: { in: 'body', type: { inboxId: 'string', 'agentId?': 'string' }, description: 'The inbox, and the agent in it.' },
        status: { in: 'body', type: { value: 'string', 'force?': 'boolean' },
          description: 'value CLOSED or OPEN (the entry does not check it); force closes one still waiting for a reply.' } } },
    'conversationItems.list': { docs: `${ref}/getConversationItems`, path: '/conversations/{conversationId}/items', params: conversationId,
      result: [{ id: 'string', customerId: 'string', 'conversationId?': 'string', timestamp: 'string',
        'initiator?': { 'id?': 'string', 'type?': 'string' }, content: 'unknown' }] },
    // Sends the reply to the customer, on the channel its `content.type` names; a conversation with no agent is
    // assigned to the token's user.
    'replies.create': { docs: `${ref}/replyToMessage`, method: 'POST', path: '/conversation-items/{itemId}/reply', kind: 'write',
      params: { itemId: { in: 'path', type: 'string', required: true, description: 'The conversation item replied to.' },
        content: { in: 'body', type: { type: 'string', body: 'string', 'bodyPlain?': 'string' }, required: true,
          description: 'type EMAIL, CHAT_MESSAGE, FACEBOOK_MESSAGE, INSTAGRAM_DIRECT, SMS, TWITTER or WHATSAPP; body the text (HTML for EMAIL).' } } },
    // An internal note on the conversation.
    'notes.create': { docs: `${ref}/addNoteToConversation`, method: 'POST', path: '/conversations/{conversationId}/notes',
      params: { ...conversationId, content: { in: 'body', type: { body: 'string' }, required: true,
        description: 'body: plain text or rich content.' } } },
    // Finds customers by one of email, phone number or external id; returns their personal data.
    'customers.search': { docs: `${ref}/findCustomers`, path: '/customer-profiles',
      params: { email: { in: 'query', type: 'string' }, phoneNumber: { in: 'query', type: 'string', description: 'E.164.' },
        externalCustomerId: { in: 'query', type: 'string' } },
      anyOf: [['email'], ['phoneNumber'], ['externalCustomerId']],
      result: [{ id: 'string', 'name?': 'string', 'emails?': [{ original: 'string', 'primary?': 'boolean' }],
        'phones?': [{ original: 'string', 'primary?': 'boolean' }], 'createdAt?': 'string', 'updatedAt?': 'string' }] },
    'inboxes.list': { docs: `${ref}/getInboxes`, path: '/inboxes', result: [{ id: 'string', 'name?': 'string', 'disabled?': 'boolean' }] },
  },
});
