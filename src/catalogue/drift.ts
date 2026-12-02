import { defineProvider } from '../catalogue.js';

/** Drift (Salesloft): OAuth 2 for an app other organizations install, then the app's own token for your organization.
 * An unreviewed app can be connected; Drift lists it for every customer after its review. Errors carry `error.type`;
 * a 429 states no wait. The conversation list is on api.drift.com, the rest on driftapi.com. No contact list: the email
 * lookup's page answers a list and its sample one contact. https://devdocs.drift.com/docs/data-and-errors */
const ref = 'https://devdocs.drift.com/docs';
const conversation = { id: 'integer', 'status?': 'string', 'contactId?': 'integer', 'inboxId?': 'integer',
  'participants?': ['integer'], 'createdAt?': 'integer', 'updatedAt?': 'integer' } as const;
const message = { id: 'integer', 'conversationId?': 'integer', 'type?': 'string', 'body?': 'unknown',
  'author?': { 'id?': 'integer', 'type?': 'string', 'bot?': 'boolean' }, 'createdAt?': 'integer' } as const;
const conversationId = { conversationId: { in: 'path', type: 'integer', required: true } } as const;

export const drift = defineProvider({
  id: 'drift', name: 'Drift', docs: `${ref}/authentication-and-scopes`,
  categories: ['support'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true,
    help: "For your own Drift account: the token won't work for anybody else, and an app other organizations install connects with the OAuth 2 sign-in. Drift's token for an app installed to your own organization, under Install App to Drift on dev.drift.com. Give the app the conversation_read and conversation_write scopes; the token reaches everything its scopes allow." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://dev.drift.com/authorize', tokenUrl: 'https://driftapi.com/oauth2/token',
    authorizeParams: { response_type: 'code' },
    help: "An admin of the Drift organization connects it. It reaches everything the app's scopes allow, set on the app's OAuth & Permissions page." },
  // No read names the organization but one that carries the token in its body: a token connection has no account id.
  { kind: 'key', identify: { request: { base: 'list', path: '/conversations/list', query: { limit: '1' } } } }],
  // The app's scopes are chosen on its OAuth & Permissions page, not in the authorize request.
  scopes: { default: [] },
  // No revoke: the uninstall takes the client secret in its URL, "POST
  // https://driftapi.com/app/uninstall?clientId={clientId}&clientSecret={clientSecret}", which no entry may send:
  // https://devdocs.drift.com/docs/app-uninstall.md
  http: { baseUrl: 'https://driftapi.com', bases: { list: 'https://api.drift.com' }, retry: {} },
  identify: { id: 'tokenAnswer.orgId' },
  errors: { detail: 'error.type' },
  // The app's Verification Token, under App Credentials: https://devdocs.drift.com/docs/webhook-events-1
  webhook: { kind: 'token', header: 'x-verification-token' },
  paging: { list: { kind: 'nextUrl', next: 'links.next' },
    messages: { kind: 'cursor', next: 'pagination.next', send: { query: 'next' } } },
  operations: {
    'conversations.list': { docs: `${ref}/list-conversations`, base: 'list', path: '/conversations/list', paging: 'list',
      records: 'data', params: { limit: { in: 'query', type: 'integer', description: 'At most 100, 25 by default.' } },
      result: { data: [conversation] } },
    'conversations.get': { docs: `${ref}/retrieve-a-conversation`, path: '/conversations/{conversationId}', notFound: 'null',
      params: conversationId, result: { data: conversation } },
    // Opens a conversation with the contact who has this email (made if none); the contact can see it on your site,
    // and, where the account emails unread messages, is emailed it once unread for a while (typically 30 minutes).
    'conversations.create': { docs: `${ref}/creating-a-conversation`, method: 'POST', path: '/conversations/new', kind: 'write',
      params: { email: { in: 'body', type: 'string', required: true },
        message: { in: 'body', type: { body: 'string' }, required: true, description: 'The first message, as HTML.' } },
      result: conversation },
    'messages.list': { docs: `${ref}/retrieve-a-conversations-messages`, path: '/conversations/{conversationId}/messages',
      paging: 'messages', records: 'data.messages', params: conversationId, result: { data: { messages: [message] } } },
    // A chat message reaches the contact, from the app's bot; a private_note stays with the agents.
    'messages.create': { docs: `${ref}/creating-a-message`, method: 'POST', path: '/conversations/{conversationId}/messages',
      kind: 'write', params: { ...conversationId,
        type: { in: 'body', type: 'string', required: true, enum: ['chat', 'private_note'],
          description: 'chat is public; private_note keeps the message internal.' },
        body: { in: 'body', type: 'string', description: 'HTML: <b>, <em> and <a> are kept.' } },
      result: { data: { messages: [message] } } },
  },
});
