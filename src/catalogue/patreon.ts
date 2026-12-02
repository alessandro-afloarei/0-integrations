import { defineProvider } from '../catalogue.js';

/** Patreon API v2: OAuth 2 for a client a creator account registers (one that reads other creators' campaigns asks
 * Patreon first, in its developers forum), its refresh token single use; or the client's Creator's Access Token, for
 * the creator who registered it. Each attribute is asked for by `fields[...]`, else a record holds only type and id.
 * A 429 may state `retry_after_seconds`; over 2,000 4xx answers in ten minutes block the API for 30 minutes. */
const fields = { 'fields[member]': { in: 'query', type: 'string',
  description: 'The attributes to return, comma-separated: full_name, email (with campaigns.members[email]), patron_status, last_charge_status, last_charge_date, next_charge_date, currently_entitled_amount_cents, pledge_relationship_start.' } } as const;
const member = { id: 'string', 'type?': 'string',
  'attributes?': { 'full_name?': 'string', 'email?': 'string', 'patron_status?': 'string', 'last_charge_status?': 'string',
    'last_charge_date?': 'string', 'next_charge_date?': 'string', 'currently_entitled_amount_cents?': 'integer' } } as const;
const ref = 'https://docs.patreon.com/#apiv2-resource-endpoints';

export const patreon = defineProvider({
  id: 'patreon', name: 'Patreon', docs: 'https://docs.patreon.com/#oauth',
  categories: ['finance'],
  fields: [{ name: 'accessToken', title: "Creator's Access Token", secret: true,
    help: "For your own campaign: the Creator's Access Token of the client you registered on the Clients & API Keys page, which reads the creator account that registered it. An app for other creators connects with the OAuth 2 sign-in." }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.patreon.com/oauth2/authorize', tokenUrl: 'https://www.patreon.com/api/oauth2/token',
    authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  // Patreon adds new scopes to the ones a person approved before, never fewer: https://docs.patreon.com/#apiv2-oauth
  scopes: { default: ['identity', 'campaigns', 'campaigns.members'] },
  // No revoke: its OAuth page documents none an app can call: https://docs.patreon.com/#oauth
  // A call without a User-Agent "may be dropped with a 403 response"; an app may send its own on its calls.
  http: { baseUrl: 'https://www.patreon.com/api/oauth2/v2',
    headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' },
    retry: { defaultWaitMs: 60_000, wait: { path: 'errors.0.retry_after_seconds', unit: 's' } } },
  errors: { detail: 'errors.0.code_name' },
  identify: { request: { path: '/identity', query: { 'fields[user]': 'full_name' } }, id: 'data.id', name: 'data.attributes.full_name' },
  paging: { cursor: { kind: 'cursor', next: 'meta.pagination.cursors.next', send: { query: 'page[cursor]' } } },
  operations: {
    // The campaigns the signed-in creator owns, which `members.list` is chosen from; one page (no paging is stated).
    'campaigns.list': { docs: ref, path: '/campaigns',
      params: { 'fields[campaign]': { in: 'query', type: 'string', description: 'The attributes to return, comma-separated: name, vanity.' } },
      result: { data: [{ id: 'string', 'type?': 'string', 'attributes?': { 'name?': 'string', 'vanity?': 'string' } }] } },
    'members.list': { docs: ref, path: '/campaigns/{campaign_id}/members', paging: 'cursor', records: 'data',
      params: { campaign_id: { in: 'path', type: 'string', required: true, description: "A campaign's id, from campaigns.list." }, ...fields,
      'page[count]': { in: 'query', type: 'integer', description: 'At most 1000 for most endpoints.' } },
      result: { data: [member] } },
    'members.get': { docs: ref, path: '/members/{member_id}',
      params: { member_id: { in: 'path', type: 'string', required: true, description: "The member's id (a UUID), not the user's." },
        ...fields },
      result: { data: member } },
  },
});
