import { defineProvider } from '../catalogue.js';
import { queryStr } from '../catalogue-helpers.js';
const ref = 'https://developer.sumup.com/api';
const transaction = { id: 'string', 'transaction_code?': 'string', 'amount?': 'number', 'currency?': 'string', 'timestamp?': 'string', 'status?': 'string', 'payment_type?': 'string', 'refunded_amount?': 'number' } as const;
const merchantCode = { in: 'path', type: 'string', required: true, description: 'The merchant\'s code: a memberships.list resource.id whose type is merchant.' } as const;
export const sumup = defineProvider({
  id: 'sumup', name: 'SumUp', docs: 'https://developer.sumup.com/tools/authorization/oauth/', categories: ['ecommerce'],
  fields: [{ name: 'apiKey', title: 'Secret API key', secret: true, help: 'For your own SumUp account: a secret API key from me.sumup.com (Settings, then For Developers, Toolkit, API Keys), not the public key. It acts for the merchant account that created it with the full set of permissions: besides reading transactions, it creates and processes checkouts (takes payments), refunds transactions, creates and manages customers and their saved cards, and manages readers, members, roles, the profile and payout settings. An app for other merchants connects with OAuth 2.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.sumup.com/authorize', tokenUrl: 'https://api.sumup.com/token', authorizeParams: { response_type: 'code' }, help: 'The grant only reads: the merchant\'s transactions and transaction history (with each card\'s network and last 4 digits, an ELV card account\'s IBAN, and where a card reader took the payment), and the user\'s profile details and memberships.' }, { kind: 'key' }],
  scopes: { default: ['transactions.history', 'user.profile_readonly'] },
  http: { baseUrl: 'https://api.sumup.com' },
  errors: { detail: 'error_code' },
  identify: { request: { path: '/v0.1/memberships', query: { limit: '1' } } },
  paging: { memberships: { kind: 'offset', send: { query: 'offset' }, list: 'items', total: { entries: 'total_count' } } },
  operations: {
    'memberships.list': { docs: `${ref}/memberships/list`, path: '/v0.1/memberships', paging: 'memberships', records: 'items', params: { limit: { in: 'query', type: 'integer', description: '1 to 25, 10 by default.' } }, result: { items: [{ id: 'string', 'type?': 'string', 'status?': 'string', 'resource?': { 'id?': 'string', 'type?': 'string', 'name?': 'string' } }], total_count: 'integer' } },
    'transactions.list': { docs: `${ref}/transactions/list`, path: '/v2.1/merchants/{merchant_code}/transactions/history', params: { merchant_code: merchantCode, limit: { in: 'query', type: 'integer', description: '10 by default.' }, order: { in: 'query', type: 'string', enum: ['ascending', 'descending'], description: 'ascending by default.' }, oldest_time: { in: 'query', type: 'string', description: 'ISO 8601: transactions created at or after it.' }, newest_time: { in: 'query', type: 'string', description: 'ISO 8601: transactions created before it.' } }, result: { 'items?': [transaction] } },
    'transactions.get': { docs: `${ref}/transactions/get`, path: '/v2.1/merchants/{merchant_code}/transactions', notFound: 'null', params: { merchant_code: merchantCode, id: queryStr, transaction_code: queryStr, foreign_transaction_id: queryStr, client_transaction_id: queryStr }, anyOf: [['id'], ['transaction_code'], ['foreign_transaction_id'], ['client_transaction_id']], result: transaction },
  },
});
