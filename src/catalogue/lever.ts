import { defineProvider } from '../catalogue.js';

/** Lever (Data API v1): OAuth 2 for apps in Lever's partner integration program, whose client Lever's team creates and
 * whose production credentials follow its review (https://hire.lever.co/developer/partner). The key, as its help
 * asks it, reaches what the OAuth 2 help names; offers, EEO answers and résumés need scopes and key permissions never
 * asked. The entry declares none of it, nor a note change. Webhooks sign a body field, not verified here. */
const ref = 'https://hire.lever.co/developer/documentation';
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 100, 100 by default.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const opportunity = { id: 'string', 'name?': 'string', 'headline?': 'string', 'emails?': ['string'], 'stage?': 'string',
  'origin?': 'string', 'createdAt?': 'number', 'updatedAt?': 'number' } as const;
const posting = { id: 'string', 'text?': 'string', 'state?': 'string',
  'categories?': { 'team?': 'string', 'department?': 'string', 'commitment?': 'string' }, 'owner?': 'string',
  'createdAt?': 'number', 'updatedAt?': 'number', 'urls?': { 'show?': 'string' } } as const;

export const lever = defineProvider({
  id: 'lever', name: 'Lever', docs: `${ref}#authentication`,
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Lever account, which needs Lever\'s Data API feature: a key from Settings, Integrations and API, API Credentials, allowed the opportunities, postings, stages, users and notes endpoints.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.lever.co/authorize', tokenUrl: 'https://auth.lever.co/oauth/token',
    authorizeParams: { response_type: 'code', audience: 'https://api.lever.co/v1/' },
    help: "A Lever Super Admin authorizes it, for the whole organization. It can also read every candidate's residential address, phone numbers and links, and view and manage every opportunity's notes, changing or deleting those made through the API." },
  { kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  scopes: { default: ['opportunities:read:admin', 'postings:read:admin', 'stages:read:admin', 'users:read:admin',
    'notes:write:admin', 'offline_access'] },
  // RFC 7009 at the server's `revocation_endpoint`, the refresh token first (§2.1; `offline_access` brings one), else
  // the access token. Its metadata lists no `revocation_endpoint_auth_methods_supported`, so HTTP Basic, RFC 8414 §2's
  // default, form-encoded as RFC 6749 §2.3.1 says:
  // https://auth.lever.co/.well-known/openid-configuration
  revoke: { client: { url: 'https://auth.lever.co/oauth/revoke', token: ['refresh', 'access'],
    body: { token: '{token}' }, clientAuth: 'basic' } },
  http: { baseUrl: 'https://api.lever.co/v1', retry: {} },
  errors: { detail: 'code' },
  // No endpoint names the account: a credential check on the smallest stages read.
  identify: { request: { path: '/stages', query: { limit: '1' } } },
  paging: { cursor: { kind: 'cursor', next: 'next', more: 'hasNext', send: { query: 'offset' } } },
  operations: {
    'opportunities.list': { docs: `${ref}#list-all-opportunities`, path: '/opportunities', paging: 'cursor', records: 'data',
      params: { email: { in: 'query', type: 'string' }, posting_id: { in: 'query', type: 'string' },
        stage_id: { in: 'query', type: 'string' }, ...limit },
      result: { data: [opportunity] } },
    'opportunities.get': { docs: `${ref}#retrieve-a-single-opportunity`, path: '/opportunities/{id}', notFound: 'null',
      params: id, result: { data: opportunity } },
    'postings.list': { docs: `${ref}#list-all-postings`, path: '/postings', paging: 'cursor', records: 'data',
      params: { state: { in: 'query', type: 'string', enum: ['published', 'internal', 'closed', 'draft', 'pending', 'rejected'] },
        ...limit },
      result: { data: [posting] } },
    'postings.get': { docs: `${ref}#retrieve-a-single-posting`, path: '/postings/{id}', notFound: 'null', params: id,
      result: { data: posting } },
    'stages.list': { docs: `${ref}#list-all-stages`, path: '/stages', paging: 'cursor', records: 'data', params: limit,
      result: { data: [{ id: 'string', 'text?': 'string' }] } },
    'users.list': { docs: `${ref}#list-all-users`, path: '/users', paging: 'cursor', records: 'data',
      params: { email: { in: 'query', type: 'string' }, includeDeactivated: { in: 'query', type: 'boolean' }, ...limit },
      result: { data: [{ id: 'string', 'name?': 'string', 'username?': 'string', 'email?': 'string', 'accessRole?': 'string',
        'jobTitle?': 'string', 'createdAt?': 'number', 'deactivatedAt?': 'number' }] } },
    // Adds a secret note to a candidate's profile, notifying no follower; a user it @-mentions is notified. It sends no
    // `perform_as`, the page's default (null).
    'notes.create': { docs: `${ref}#create-a-note`, method: 'POST', path: '/opportunities/{opportunity}/notes', kind: 'write',
      params: { opportunity: { in: 'path', type: 'string', required: true },
        value: { in: 'body', type: 'string', required: true, description: 'The note. Users @-mentioned in it by username receive notifications about the note.' },
        secret: { in: 'body', type: true, required: true,
          description: 'Seen only by users with Sensitive Information Privileges for its postings and users who have been @-mentioned.' },
        notifyFollowers: { in: 'body', type: false, required: true } },
      result: { data: { noteId: 'string' } } },
  },
});
