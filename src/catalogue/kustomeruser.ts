import { defineProvider } from '../catalogue.js';

/** Kustomer (user): OAuth 2 on the customer's own org, acting as the Kustomer user who signs in, not as an API key's
 * machine user (the `kustomer` entry); its authorize URL is on the org's sign-in host, its token on the org's API host.
 * A 429 waits until the later of the two resets it can carry (epoch seconds), the record's and the org's:
 * https://developer.kustomer.com/docs/concepts/rate-limits */
const ref = 'https://developer.kustomer.com/api/core-resources';
const conversation = { id: 'string', attributes: { name: 'string', status: 'string', 'priority?': 'integer',
  createdAt: 'string', updatedAt: 'string' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer', description: 'At most 100 on most lists.' } } as const;

export const kustomeruser = defineProvider({
  id: 'kustomeruser', name: 'Kustomer (user)', docs: 'https://developer.kustomer.com/docs/get-started/oauth',
  categories: ['support'],
  fields: [{ name: 'org', title: 'Kustomer org', help: 'The subdomain you sign in at: acme in acme.kustomerapp.com.' }],
  // "Both endpoints are on your customer's org, not on a global host": https://developer.kustomer.com/docs/get-started/oauth
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{org}.kustomerapp.com/oauth/authorize', tokenUrl: 'https://{org}.api.kustomerapp.com/oauth/token',
    help: 'Acts as the Kustomer user who signs in, with what that user may reach in the org, not only the reads this connection makes.' }],
  scopes: { default: [] },
  http: { baseUrl: 'https://{org}.api.kustomerapp.com/v1', host: '*.kustomerapp.com',
    retry: { onlyStated: true, wait: { header: ['x-ratelimit-object-reset', 'x-ratelimit-reset'], unit: 'epochSeconds' } } },
  // The current user is the signed-in person for OAuth: https://developer.kustomer.com/docs/get-started/authentication
  identify: { request: { path: '/users/current' }, id: 'data.id', name: ['data.attributes.name', 'data.attributes.email'] },
  errors: { detail: 'errors.0.code' },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'conversations.list': { docs: `${ref}/get-conversations`, path: '/conversations', paging: 'next', records: 'data',
      params: pageSize, result: { data: [conversation] } },
    'conversations.get': { docs: `${ref}/get-conversation-by-id`, path: '/conversations/{id}', notFound: 'null', params: id,
      result: { data: conversation } },
    'messages.list': { docs: `${ref}/get-messages-by-conversation`, path: '/conversations/{id}/messages', paging: 'next',
      records: 'data', params: { ...id, ...pageSize },
      result: { data: [{ id: 'string', attributes: { channel: 'string', direction: 'string', preview: 'string',
        'status?': 'string', sentAt: 'string', createdAt: 'string' } }] } },
    // Returns customers' personal data; the first 10,000 only.
    'customers.list': { docs: `${ref}/get-customers`, path: '/customers', paging: 'next', records: 'data',
      params: { pageSize: { in: 'query', type: 'integer', description: 'At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000.' } },
      result: { data: [{ id: 'string', attributes: { name: 'string', 'emails?': [{ 'email?': 'string' }],
        'phones?': [{ 'phone?': 'string' }], createdAt: 'string', updatedAt: 'string' } }] } },
  },
});
