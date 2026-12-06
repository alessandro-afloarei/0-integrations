import { defineProvider } from '../catalogue.js';
import { bodyStr, pathInt } from '../catalogue-helpers.js';
const contact = { id: 'integer', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'company?': 'string', 'ownerUserId?': 'integer', 'createdAt?': 'string', 'lastModifiedAt?': 'string' } as const;
const written = { firstName: bodyStr, lastName: bodyStr, title: bodyStr, company: bodyStr, phone: bodyStr, linkedInUrl: bodyStr } as const;
const top = { top: { in: 'query', type: 'integer', description: 'At most 1000, 25 by default.' } } as const;
const ref = 'https://docs.reply.io/api-reference';
export const replyio = defineProvider({
  id: 'replyio', name: 'Reply.io', docs: 'https://docs.reply.io/api-reference/authentication', categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'A user API key, under Settings, then API Key, which acts as you: a Team key also works but acts as the workspace owner, and an Organization key needs the acting user ID below. Give it the contacts:write and sequences:operate scopes (each also covers reading).' }, { name: 'userId', title: 'Acting user ID', optional: true, help: 'Only for an Organization API key, which must name on every request the Reply user it acts as: that user\'s ID. Leave it blank for a user API key. Given with a Team key, the key acts as that user.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.reply.io', headers: { 'x-user-id': '{userId}' }, retry: {} },
  identify: { request: { path: '/v3/whoami' }, id: 'userId', name: 'username' },
  errors: { detail: 'code' },
  paging: { skip: { kind: 'offset', send: { query: 'skip' }, list: 'items', more: 'hasMore' } },
  operations: {
    'sequences.list': { docs: `${ref}/sequences/list-all-sequences`, path: '/v3/sequences', paging: 'skip', records: 'items', params: top, result: { items: [{ id: 'integer', 'name?': 'string', 'status?': 'string', 'isArchived?': 'boolean', 'ownerUserId?': 'integer', 'created?': 'string' }] } },
    'contacts.list': { docs: `${ref}/contacts/list-all-contacts`, path: '/v3/contacts', paging: 'skip', records: 'items', params: top, result: { items: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/get-a-contact`, path: '/v3/contacts/{id}', notFound: 'null', params: { id: pathInt }, result: contact },
    'contacts.create': { docs: `${ref}/contacts/create-a-contact`, method: 'POST', path: '/v3/contacts', anyOf: [['email'], ['linkedInUrl']], params: { ...written, email: { in: 'body', type: 'string', description: 'The email.' }, linkedInUrl: { in: 'body', type: 'string', description: 'The LinkedIn profile URL.' } }, result: contact },
    'contacts.update': { docs: `${ref}/contacts/update-a-contact`, method: 'PATCH', path: '/v3/contacts/{id}', params: { id: pathInt, email: bodyStr, ...written }, result: contact },
    'contactLinks.create': { docs: `${ref}/sequence-contacts/bulk-add-contacts-to-sequence`, method: 'POST', path: '/v3/sequences/{id}/contact-links/bulk', params: { id: pathInt, contactIds: { in: 'body', type: ['integer'], required: true, description: 'Up to 10,000 contact ids.' } }, result: { 'added?': ['integer'], 'notProcessed?': 'unknown' } },
  },
});
