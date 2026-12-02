import { defineProvider } from '../catalogue.js';

/** SumUp: OAuth 2 for an application any SumUp merchant account registers, then a secret API key for your own account.
 * A connection has no account id: no read names the caller, so identify checks the credential on its memberships. A
 * transaction also carries `user` (the merchant's email), `card_type`, `entry_mode` and, read alone, `card`, `lat`,
 * `lon`, `location`, `links` and `elv_account` (an IBAN); none is declared: https://developer.sumup.com/openapi.json */
const ref = 'https://developer.sumup.com/api';
const transaction = { id: 'string', 'transaction_code?': 'string', 'amount?': 'number', 'currency?': 'string',
  'timestamp?': 'string', 'status?': 'string', 'payment_type?': 'string', 'refunded_amount?': 'number' } as const;
const merchantCode = { in: 'path', type: 'string', required: true,
  description: 'The merchant\'s code: a memberships.list resource.id whose type is merchant.' } as const;

export const sumup = defineProvider({
  id: 'sumup', name: 'SumUp', docs: 'https://developer.sumup.com/tools/authorization/oauth/',
  categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'Secret API key', secret: true,
    help: 'For your own SumUp account: a secret API key from me.sumup.com (Settings, then For Developers, Toolkit, API Keys), not the public key. It acts for the merchant account that created it with the full set of permissions: besides reading transactions, it creates and processes checkouts (takes payments), refunds transactions, creates and manages customers and their saved cards, and manages readers, members, roles, the profile and payout settings. An app for other merchants connects with OAuth 2.' }],
  // Scopes are always sent: with none, SumUp grants defaults that include `user.app-settings`, which modifies the
  // mobile app's settings. A refresh "may also return a new refresh token".
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.sumup.com/authorize', tokenUrl: 'https://api.sumup.com/token',
    authorizeParams: { response_type: 'code' },
    help: 'The grant only reads: the merchant\'s transactions and transaction history (with each card\'s network and last 4 digits, an ELV card account\'s IBAN, and where a card reader took the payment), and the user\'s profile details and memberships.' },
  { kind: 'key' }],
  scopes: { default: ['transactions.history', 'user.profile_readonly'] },
  // No revoke: its OAuth page documents none an app can call: https://developer.sumup.com/tools/authorization/oauth/
  http: { baseUrl: 'https://api.sumup.com' },
  errors: { detail: 'error_code' },
  identify: { request: { path: '/v0.1/memberships', query: { limit: '1' } } },
  paging: { memberships: { kind: 'offset', send: { query: 'offset' }, list: 'items', total: { entries: 'total_count' } } },
  operations: {
    // The list a transactions read's merchant code is chosen from.
    'memberships.list': { docs: `${ref}/memberships/list`, path: '/v0.1/memberships', paging: 'memberships', records: 'items',
      params: { limit: { in: 'query', type: 'integer', description: '1 to 25, 10 by default.' } },
      result: { items: [{ id: 'string', 'type?': 'string', 'status?': 'string',
        'resource?': { 'id?': 'string', 'type?': 'string', 'name?': 'string' } }], total_count: 'integer' } },
    // One page: the next page is a query string in `links`, which the engine does not follow.
    'transactions.list': { docs: `${ref}/transactions/list`, path: '/v2.1/merchants/{merchant_code}/transactions/history',
      params: { merchant_code: merchantCode, limit: { in: 'query', type: 'integer', description: '10 by default.' },
        order: { in: 'query', type: 'string', enum: ['ascending', 'descending'], description: 'ascending by default.' },
        oldest_time: { in: 'query', type: 'string', description: 'ISO 8601: transactions created at or after it.' },
        newest_time: { in: 'query', type: 'string', description: 'ISO 8601: transactions created before it.' } },
      result: { 'items?': [transaction] } },
    'transactions.get': { docs: `${ref}/transactions/get`, path: '/v2.1/merchants/{merchant_code}/transactions', notFound: 'null',
      params: { merchant_code: merchantCode, id: { in: 'query', type: 'string' }, transaction_code: { in: 'query', type: 'string' },
        foreign_transaction_id: { in: 'query', type: 'string' }, client_transaction_id: { in: 'query', type: 'string' } },
      anyOf: [['id'], ['transaction_code'], ['foreign_transaction_id'], ['client_transaction_id']], result: transaction },
  },
});
