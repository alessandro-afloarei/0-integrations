import { defineProvider } from '../catalogue.js';

/** Brex: OAuth 2 for other Brex accounts; Brex issues the client after its partner review
 * (https://developer.brex.com/docs/partner_onboarding). A 429 past 1,000 requests in 60 seconds per client and account:
 * https://developer.brex.com/guides/rate_limits; errors: https://developer.brex.com/guides/error_codes; Standard
 * Webhooks, the secret from `GET /v1/webhooks/secrets`: https://developer.brex.com/guides/webhooks */
const money = { 'amount?': 'integer', 'currency?': 'string' } as const;
const cashAccount = { id: 'string', 'name?': 'string', 'status?': 'string', 'primary?': 'boolean', 'current_balance?': money,
  'available_balance?': money } as const;
const vendor = { id: 'string', 'company_name?': 'string', 'email?': 'string', 'phone?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '100 by default, at most 1000.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developer.brex.com/openapi';

export const brex = defineProvider({
  id: 'brex', name: 'Brex', docs: 'https://developer.brex.com/guides/partner_authentication',
  categories: ['finance'],
  fields: [{ name: 'userToken', title: 'User token', secret: true,
    help: 'For your own Brex account: an app for other Brex accounts connects with the OAuth 2 sign-in. Create it in the Brex dashboard under Developer, Settings as an account admin (most Brex APIs accept only an account admin), with the scopes companies.readonly, accounts.cash.readonly, transactions.cash.readonly, cards.readonly, users.readonly, vendors.readonly and vendors. The cash accounts need Brex Cash on the account. A token unused for 90 days expires.' }],
  // `prompt=consent` lets a person who reaches several Brex accounts choose which one to connect, as the page advises.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts-api.brex.com/oauth2/default/v1/authorize',
    tokenUrl: 'https://accounts-api.brex.com/oauth2/default/v1/token', authorizeParams: { response_type: 'code', prompt: 'consent' },
    help: "Its vendor permission also lets it change vendors' details and payment accounts, and delete vendors." },
  { kind: 'key' }],
  // `offline_access` asks for a refresh token; each refresh returns a new one. The user token with `vendors` reaches
  // what the OAuth 2 help names; the entry declares none of it.
  scopes: { default: ['offline_access', 'companies.readonly', 'accounts.cash.readonly', 'transactions.cash.readonly',
    'cards.readonly', 'users.readonly', 'vendors.readonly', 'vendors'] },
  // "you may want to revoke your refresh token. In order to do so, hit the refresh token revocation endpoint", the
  // page's "{staging or production base URL}/v1/revoke" with `token`, `client_id` and `client_secret`, which the
  // server's metadata ("the source of truth for the base URL") names its RFC 7009 `revocation_endpoint`. The page writes
  // that body as JSON; RFC 7009 takes a form, so the entry sends a form:
  // https://developer.brex.com/guides/partner_authentication,
  // https://accounts-api.brex.com/oauth2/default/.well-known/oauth-authorization-server
  revoke: { url: 'https://accounts-api.brex.com/oauth2/default/v1/revoke', token: ['refresh'] },
  // The user token and the one production host: https://developer.brex.com/guides/authentication
  http: { baseUrl: 'https://api.brex.com', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/v2/company' }, id: 'id', name: 'legal_name' },
  errors: { detail: ['code', 'type'] },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  // https://developer.brex.com/guides/pagination
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  operations: {
    'accounts.list': { docs: `${ref}/transactions_api/accounts/listaccounts`, path: '/v2/accounts/cash',
      result: { items: [cashAccount] } },
    'accounts.get': { docs: `${ref}/transactions_api/accounts/getaccount`, path: '/v2/accounts/cash/{id}', notFound: 'null',
      params: id, result: cashAccount },
    'transactions.list': { docs: `${ref}/transactions_api/transactions/listcashtransactions`, path: '/v2/transactions/cash/{id}',
      paging: 'cursor', records: 'items',
      params: { ...id, posted_at_start: { in: 'query', type: 'string', description: 'RFC 3339; only transactions posted from then.' },
        ...limit },
      result: { items: [{ id: 'string', 'description?': 'string', 'amount?': money, 'initiated_at_date?': 'string',
        'posted_at_date?': 'string', 'type?': 'string', 'transfer_id?': 'string' }] } },
    'cards.list': { docs: `${ref}/team_api/cards/listcardsbyuserid`, path: '/v2/cards', paging: 'cursor', records: 'items',
      params: { user_id: { in: 'query', type: 'string', description: 'The cards of this user.' }, ...limit },
      result: { items: [{ id: 'string', 'card_name?': 'string', 'last_four?': 'string', 'status?': 'string', 'card_type?': 'string',
        'limit_type?': 'string', 'owner?': 'unknown', 'created_at?': 'string' }] } },
    'users.list': { docs: `${ref}/team_api/users/listusers`, path: '/v2/users', paging: 'cursor', records: 'items',
      params: { email: { in: 'query', type: 'string' },
        name: { in: 'query', type: 'string', description: 'A fuzzy match on first name, last name and email.' }, ...limit },
      result: { items: [{ id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'status?': 'string',
        'manager_id?': 'string', 'department_id?': 'string', 'role_name?': 'string' }] } },
    'vendors.list': { docs: `${ref}/payments_api/vendors/listvendors`, path: '/v1/vendors', paging: 'cursor', records: 'items',
      params: { name: { in: 'query', type: 'string', description: 'Matches the vendor name.' }, ...limit },
      result: { items: [vendor] } },
    'vendors.get': { docs: `${ref}/payments_api/vendors/getvendorbyid`, path: '/v1/vendors/{id}', notFound: 'null', params: id,
      result: vendor },
    // Adds a vendor with its name, email and phone; no payment account is offered, and it pays no one.
    'vendors.create': { docs: `${ref}/payments_api/vendors/createvendor`, method: 'POST', path: '/v1/vendors', kind: 'write',
      params: { 'idempotency-key': { in: 'header', type: 'string', required: true,
        description: 'A random key you keep: a repeat with the same key is ignored as a duplicate.' },
        company_name: { in: 'body', type: 'string', required: true, description: 'Unique among the account\'s vendors.' },
        email: { in: 'body', type: 'string' }, phone: { in: 'body', type: 'string' } },
      result: vendor },
  },
});
