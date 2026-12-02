import { defineProvider } from '../catalogue.js';

/** Kustomer (user): OAuth 2 on the org's own hosts, as the signed-in user, not an API key's machine user (`kustomer`).
 * The client is an app the org installs; Kustomer lists an app in every org's App Directory after its review:
 * https://developer.kustomer.com/docs/apps/marketplace. A 429 waits for the later of its two resets (epoch seconds):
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
  // "Both endpoints are on your customer's org, not on a global host":
  // https://developer.kustomer.com/docs/get-started/oauth
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{org}.kustomerapp.com/oauth/authorize', tokenUrl: 'https://{org}.api.kustomerapp.com/oauth/token',
    authorizeParams: { response_type: 'code' },
    help: "An admin of your Kustomer org first installs the app there (Settings › Apps › App Directory). It then acts as you: what it does appears under your name, and never goes beyond what you may do yourself. Its scopes, Kustomer's customer, conversation and message roles with no action, cover every action on those records: reading, creating, updating and deleting customers, conversations and messages, not only the reads this connection makes. It stays connected with a refresh token." }],
  // Scopes are roles "written without an action to cover every action on a resource"; `offline_access` adds a refresh
  // token: https://developer.kustomer.com/docs/get-started/oauth
  scopes: { default: ['org.permission.conversation', 'org.permission.message', 'org.permission.customer', 'offline_access'] },
  // "Revoke the token you're using, such as on sign-out" ("any valid credential works"):
  // https://developer.kustomer.com/api/access-management/delete-current-auth-token
  revoke: { request: { method: 'DELETE', path: '/auth/tokens/current' } },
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
