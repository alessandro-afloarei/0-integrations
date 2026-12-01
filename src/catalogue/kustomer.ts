import { defineProvider } from '../catalogue.js';

/** Kustomer: an API key as Bearer, on the org's own API host, which routes to its region; it acts as the key's machine
 * user. A 429 waits until the later of the two resets it can carry (epoch seconds), the record's and the org's:
 * https://developer.kustomer.com/docs/concepts/rate-limits. A conversation or note the API makes sends nothing to the
 * customer, and a message the API makes is a record only: no message create. */
const ref = 'https://developer.kustomer.com/api/core-resources';
const conversation = { id: 'string', attributes: { name: 'string', status: 'string', 'priority?': 'integer',
  createdAt: 'string', updatedAt: 'string' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer', description: 'At most 100 on most lists.' } } as const;
const written = { name: { in: 'body', type: 'string' },
  priority: { in: 'body', type: 'integer', description: '1 (lowest) to 5 (highest).' },
  assignedUsers: { in: 'body', type: ['string'], description: 'Up to 10 user ids; replaces the list.' },
  assignedTeams: { in: 'body', type: ['string'], description: 'Up to 10 team ids; replaces the list.' } } as const;
const status = { in: 'body', type: 'string', enum: ['open', 'done'] } as const;

export const kustomer = defineProvider({
  id: 'kustomer', name: 'Kustomer', docs: 'https://developer.kustomer.com/docs/get-started/api-keys-and-roles',
  categories: ['support'],
  fields: [{ name: 'org', title: 'Kustomer org',
    help: 'The subdomain you sign in at: acme in acme.kustomerapp.com.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An admin makes it under Settings > Security > API Keys. Give it only the roles these calls need: org.permission.conversation.read, .create and .update, org.permission.message.read, org.permission.note.create and org.permission.customer.read. Its roles cannot be changed later. To act as the person who signs in instead, connect Kustomer (user).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{org}.api.kustomerapp.com/v1', host: '*.api.kustomerapp.com',
    retry: { onlyStated: true, wait: { header: ['x-ratelimit-object-reset', 'x-ratelimit-reset'], unit: 'epochSeconds' } } },
  identify: { request: { path: '/users/current' }, id: 'data.id', name: ['data.attributes.name', 'data.attributes.email'] },
  errors: { detail: 'errors.0.code' },
  // Hex HMAC-SHA256 of the raw body, keyed by the webhook's token; no timestamp, so a delivery is deduped on the
  // envelope's `id`, which every attempt sends again: https://developer.kustomer.com/docs/events/delivery-and-retries
  webhook: { kind: 'hmac', header: 'x-kustomer-webhook-signature', deliveryId: { body: ['id'] } },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'conversations.list': { docs: `${ref}/get-conversations`, path: '/conversations', paging: 'next', records: 'data',
      params: pageSize, result: { data: [conversation] } },
    'conversations.get': { docs: `${ref}/get-conversation-by-id`, path: '/conversations/{id}', notFound: 'null', params: id,
      result: { data: conversation } },
    'conversations.create': { docs: `${ref}/create-conversation`, method: 'POST', path: '/conversations',
      params: { customer: { in: 'body', type: 'string', required: true, description: "The customer's id." }, ...written, status },
      result: { data: conversation } },
    // Changes only the fields it is sent (the page's patch semantics, without `replace`).
    'conversations.update': { docs: `${ref}/update-conversation`, method: 'PUT', path: '/conversations/{id}',
      params: { ...id, ...written, status: { ...status, description: 'Snoozing needs a snooze object the entry does not send.' } },
      result: { data: conversation } },
    'messages.list': { docs: `${ref}/get-messages-by-conversation`, path: '/conversations/{id}/messages', paging: 'next',
      records: 'data', params: { ...id, ...pageSize },
      result: { data: [{ id: 'string', attributes: { channel: 'string', direction: 'string', preview: 'string',
        'status?': 'string', sentAt: 'string', createdAt: 'string' } }] } },
    // An internal note: customers never see notes.
    'notes.create': { docs: `${ref}/create-note-within-conversation`, method: 'POST', path: '/conversations/{id}/notes',
      params: { ...id, body: { in: 'body', type: 'string', required: true, description: 'Up to 10,240 characters.' } },
      result: { data: { id: 'string', attributes: { body: 'string', createdAt: 'string' } } } },
    // Returns customers' personal data; the first 10,000 only.
    'customers.list': { docs: `${ref}/get-customers`, path: '/customers', paging: 'next', records: 'data',
      params: { pageSize: { in: 'query', type: 'integer', description: 'At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000.' } },
      result: { data: [{ id: 'string', attributes: { name: 'string', 'emails?': [{ 'email?': 'string' }],
        'phones?': [{ 'phone?': 'string' }], createdAt: 'string', updatedAt: 'string' } }] } },
  },
});
