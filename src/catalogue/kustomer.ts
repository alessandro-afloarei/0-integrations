import { defineProvider } from '../catalogue.js';
import { bodyStr, kustomerReads } from '../catalogue-helpers.js';
const ref = 'https://developer.kustomer.com/api/core-resources';
const reads = kustomerReads();
const { params: id, result: { data: conversation } } = reads['conversations.get'];
const written = { name: bodyStr, priority: { in: 'body', type: 'integer', description: '1 (lowest) to 5 (highest).' }, assignedUsers: { in: 'body', type: ['string'], description: 'Up to 10 user ids; replaces the list.' }, assignedTeams: { in: 'body', type: ['string'], description: 'Up to 10 team ids; replaces the list.' } } as const;
const status = { in: 'body', type: 'string', enum: ['open', 'done'] } as const;
export const kustomer = defineProvider({
  id: 'kustomer', name: 'Kustomer', docs: 'https://developer.kustomer.com/docs/get-started/api-keys-and-roles', categories: ['support'],
  fields: [{ name: 'org', title: 'Kustomer org', help: 'The subdomain you sign in at: acme in acme.kustomerapp.com.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'An admin makes it under Settings > Security > API Keys. Give it only the roles these calls need: org.permission.conversation.read, .create and .update, org.permission.message.read, org.permission.note.create and org.permission.customer.read. Its roles cannot be changed later. To act as the person who signs in instead, connect Kustomer (user).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{org}.api.kustomerapp.com/v1', host: '*.api.kustomerapp.com', retry: { onlyStated: true, wait: { header: ['x-ratelimit-object-reset', 'x-ratelimit-reset'], unit: 'epochSeconds' } } },
  identify: { request: { path: '/users/current' }, id: 'data.id', name: ['data.attributes.name', 'data.attributes.email'] },
  errors: { detail: 'errors.0.code' },
  webhook: { kind: 'hmac', header: 'x-kustomer-webhook-signature', deliveryId: { body: ['id'] } },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'conversations.list': reads['conversations.list'],
    'conversations.get': reads['conversations.get'],
    'conversations.create': { docs: `${ref}/create-conversation`, method: 'POST', path: '/conversations', params: { customer: { in: 'body', type: 'string', required: true, description: "The customer's id." }, ...written, status }, result: { data: conversation } },
    'conversations.update': { docs: `${ref}/update-conversation`, method: 'PUT', path: '/conversations/{id}', params: { ...id, ...written, status: { ...status, description: 'Snoozing needs a snooze object the entry does not send.' } }, result: { data: conversation } },
    'messages.list': reads['messages.list'],
    'notes.create': { docs: `${ref}/create-note-within-conversation`, method: 'POST', path: '/conversations/{id}/notes', params: { ...id, body: { in: 'body', type: 'string', required: true, description: 'Up to 10,240 characters.' } }, result: { data: { id: 'string', attributes: { body: 'string', createdAt: 'string' } } } },
    'customers.list': reads['customers.list'],
  },
});
