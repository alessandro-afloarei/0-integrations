import { defineProvider } from '../catalogue.js';
import { kustomerReads } from '../catalogue-helpers.js';
export const kustomeruser = defineProvider({
  id: 'kustomeruser', name: 'Kustomer (user)', docs: 'https://developer.kustomer.com/docs/get-started/oauth', categories: ['support'],
  fields: [{ name: 'org', title: 'Kustomer org', help: 'The subdomain you sign in at: acme in acme.kustomerapp.com.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{org}.kustomerapp.com/oauth/authorize', tokenUrl: 'https://{org}.api.kustomerapp.com/oauth/token', authorizeParams: { response_type: 'code' }, help: "An admin of your Kustomer org first installs the app there (Settings › Apps › App Directory). It then acts as you: what it does appears under your name, and never goes beyond what you may do yourself. Its scopes, Kustomer's customer, conversation and message roles with no action, cover every action on those records: reading, creating, updating and deleting customers, conversations and messages, not only the reads this connection makes. It stays connected with a refresh token." }],
  scopes: { default: ['org.permission.conversation', 'org.permission.message', 'org.permission.customer', 'offline_access'] },
  revoke: { request: { method: 'DELETE', path: '/auth/tokens/current' } },
  http: { baseUrl: 'https://{org}.api.kustomerapp.com/v1', host: '*.kustomerapp.com', retry: { onlyStated: true, wait: { header: ['x-ratelimit-object-reset', 'x-ratelimit-reset'], unit: 'epochSeconds' } } },
  identify: { request: { path: '/users/current' }, id: 'data.id', name: ['data.attributes.name', 'data.attributes.email'] },
  errors: { detail: 'errors.0.code' },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: kustomerReads(),
});
