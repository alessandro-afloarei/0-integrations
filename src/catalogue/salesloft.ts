import { defineProvider } from '../catalogue.js';

/** Salesloft, pages under https://developers.salesloft.com/docs/: other teams use an OAuth 2 app once Salesloft
 * allowlists it (platform/marketplace/submission-checklist/). Identify needs no scope (api/me-index/); key, envelope,
 * paging: platform/api-basics/ (api-key-authentication/, request-response-format/, filtering-paging-sorting/); webhooks
 * (hex HMAC-SHA1): platform/webhooks/delivery-headers/. A person added to a cadence gets its steps: some email them. */
const person = { id: 'integer', 'display_name?': 'string', 'email_address?': 'string', 'account?': { 'id?': 'integer' },
  'owner?': { 'id?': 'integer' }, 'created_at?': 'string', 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '1 to 100, 25 by default.' } } as const;
const id = { in: 'path', type: 'string', required: true } as const;
const written = { first_name: { in: 'body', type: 'string' }, last_name: { in: 'body', type: 'string' },
  title: { in: 'body', type: 'string' }, phone: { in: 'body', type: 'string' }, account_id: { in: 'body', type: 'integer' },
  owner_id: { in: 'body', type: 'integer' } } as const;
const api = 'https://developers.salesloft.com/docs/api';

export const salesloft = defineProvider({
  id: 'salesloft', name: 'Salesloft', docs: 'https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/',
  categories: ['sales'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Salesloft account: Salesloft makes API keys for customers, and an app for other people connects with the OAuth 2 sign-in. Give the key the people:read, people:write, cadences:read and cadences:write scopes.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.salesloft.com/oauth/authorize', tokenUrl: 'https://accounts.salesloft.com/oauth/token',
    json: true, authorizeParams: { response_type: 'code' },
    help: 'Its cadence permission also lets it create and import cadences, activate draft ones, archive cadences in bulk, add many people to a cadence at once (its steps may email them) and record ongoing actions; its people permission also creates and changes person stages.' }, { kind: 'key' }],
  // The key with these scopes reaches what the OAuth 2 help names; the entry declares none of it.
  scopes: { default: ['people:read', 'people:write', 'cadences:read', 'cadences:write'] },
  // No revoke: its OAuth page documents none an app can call: https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/
  http: { baseUrl: 'https://api.salesloft.com', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/v2/me' }, id: 'data.id', name: ['data.name', 'data.email'] },
  webhook: { kind: 'hmac', header: 'x-salesloft-signature', hash: 'sha1' },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data' } },
  operations: {
    'cadences.list': { docs: `${api}/cadences-index/`, path: '/v2/cadences', paging: 'page', records: 'data', params: perPage,
      result: { data: [{ id: 'integer', 'name?': 'string', 'current_state?': 'string', 'archived?': 'boolean',
        'owner?': { 'id?': 'integer' }, 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'people.list': { docs: `${api}/people-index/`, path: '/v2/people', paging: 'page', records: 'data', params: perPage,
      result: { data: [person] } },
    'people.get': { docs: `${api}/people-show/`, path: '/v2/people/{id}', notFound: 'null', params: { id }, result: { data: person } },
    'people.create': { docs: `${api}/people-create/`, method: 'POST', path: '/v2/people', anyOf: [['email_address'], ['phone'], ['last_name']],
      params: { ...written, email_address: { in: 'body', type: 'string' } },
      result: { data: person } },
    'people.update': { docs: `${api}/people-update/`, method: 'PUT', path: '/v2/people/{id}',
      params: { id, email_address: { in: 'body', type: 'string' }, ...written }, result: { data: person } },
    // Adds a person to a cadence for the connected user: its steps then run, and an email step may email the person
    // (https://developers.salesloft.com/docs/platform/cadence-imports/steps/). The body is multipart with no parts.
    'cadenceMemberships.create': { docs: `${api}/cadence-memberships-create/`, method: 'POST', kind: 'write', multipart: true,
      path: '/v2/cadence_memberships',
      params: { person_id: { in: 'query', type: 'integer', required: true, description: 'A person the user can see.' },
        cadence_id: { in: 'query', type: 'integer', required: true, description: 'A cadence the user can see.' } },
      result: { data: { id: 'integer', 'current_state?': 'string', 'person?': { 'id?': 'integer' }, 'cadence?': { 'id?': 'integer' },
        'added_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } } },
  },
});
