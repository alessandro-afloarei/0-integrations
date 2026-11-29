import { defineProvider } from '../catalogue.js';

/** Qonto: OAuth 2 with an app made in its Developer Portal; an app that connects its customers' accounts and asks a
 * sensitive scope (organization.read) needs Qonto's validation first:
 * https://docs.qonto.com/guides/developer-portal/developer-guidelines.md. Production hosts only; a 429 past 1,000
 * requests in 10 s: https://docs.qonto.com/api-reference/business-api/introduction/rate-limits.md. Webhooks sign `t`, which
 * the page asks no check of, and name no delivery id: a replay of the same bytes verifies, as often as it is sent. */
const account = { id: 'string', 'name?': 'string', 'status?': 'string', 'main?': 'boolean', 'iban?': 'string',
  'currency?': 'string', 'balance_cents?': 'integer', 'authorized_balance_cents?': 'integer' } as const;
const transaction = { id: 'string', 'label?': 'string', 'amount_cents?': 'integer', 'side?': 'string', 'operation_type?': 'string',
  'status?': 'string', 'settled_at?': 'string', 'bank_account_id?': 'string' } as const;
const beneficiary = { id: 'string', 'name?': 'string', 'iban?': 'string', 'bic?': 'string', 'email?': 'string', 'status?': 'string',
  'trusted?': 'boolean', 'updated_at?': 'string' } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://docs.qonto.com/api-reference/business-api';

export const qonto = defineProvider({
  id: 'qonto', name: 'Qonto', docs: 'https://docs.qonto.com/guides/authentication/oauth-flow.md',
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.qonto.com/oauth2/auth', tokenUrl: 'https://oauth.qonto.com/oauth2/token',
    authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'login', title: 'Login',
    help: 'For your own Qonto organization: an app for other organizations connects with the OAuth 2 sign-in. Find the login and the secret key in Qonto under Integrations and Partnerships, then API key. The key reads transactions, memberships and SEPA beneficiaries; bank accounts (list and get) and cards need OAuth 2.' },
  { name: 'secretKey', title: 'Secret key', secret: true }],
  // The login and the secret key joined by a colon, not Basic: "no Base64 encoding involved".
  send: { header: 'authorization', value: '{login}:{secretKey}' } }],
  // `offline_access` asks for a refresh token (one use: each refresh returns a new one).
  scopes: { default: ['offline_access', 'organization.read', 'card.read'] },
  // "Revokes the OAuth 2 consents for the authenticated membership", disconnecting the app.
  revoke: { request: { method: 'DELETE', path: '/v2/oauth2/consents' } },
  // https://docs.qonto.com/api-reference/business-api/introduction/base-urls.md
  http: { baseUrl: 'https://thirdparty.qonto.com', retry: {} },
  identify: { request: { path: '/v2/organization' }, id: 'organization.id', name: ['organization.name', 'organization.legal_name'] },
  // https://docs.qonto.com/api-reference/business-api/introduction/errors.md
  errors: { detail: 'errors.0.code' },
  // `t={timestamp},v1={signature}`, over `{timestamp}.{raw_request_body}`: https://docs.qonto.com/guides/webhooks/setup.md
  webhook: { kind: 'hmac', header: 'x-qonto-signature', part: 'v1', timestamp: { part: 't', unchecked: true }, signed: '{timestamp}.{body}' },
  // Pages count from 1 (https://docs.qonto.com/api-reference/business-api/introduction/pagination.md). The bank
  // account list states no `meta`: its walk ends on the first empty page.
  paging: { bankAccounts: { kind: 'page', send: { query: 'page' }, list: 'bank_accounts' },
    transactions: { kind: 'page', send: { query: 'page' }, list: 'transactions', more: 'meta.next_page' },
    cards: { kind: 'page', send: { query: 'page' }, list: 'cards', more: 'meta.next_page' },
    memberships: { kind: 'page', send: { query: 'page' }, list: 'memberships', more: 'meta.next_page' },
    beneficiaries: { kind: 'page', send: { query: 'page' }, list: 'beneficiaries', more: 'meta.next_page' } },
  operations: {
    'accounts.list': { docs: `${ref}/organization-accounts/business-accounts/list`, path: '/v2/bank_accounts',
      paging: 'bankAccounts', records: 'bank_accounts',
      params: { per_page: { in: 'query', type: 'integer', description: 'From 1 to 100.' } }, result: { bank_accounts: [account] } },
    'accounts.get': { docs: `${ref}/organization-accounts/business-accounts/show`, path: '/v2/bank_accounts/{id}',
      notFound: 'null', params: id, result: { bank_account: account } },
    'transactions.list': { docs: `${ref}/transactions-statements/transactions/list-transactions`, path: '/v2/transactions',
      paging: 'transactions', records: 'transactions', anyOf: [['bank_account_id'], ['iban']],
      params: { bank_account_id: { in: 'query', type: 'string', description: 'Wins over `iban` when both are given.' },
        iban: { in: 'query', type: 'string' }, side: { in: 'query', type: 'string', enum: ['credit', 'debit'] },
        settled_at_from: { in: 'query', type: 'string', description: 'ISO 8601. Only completed transactions are listed.' },
        settled_at_to: { in: 'query', type: 'string', description: 'ISO 8601.' },
        updated_at_from: { in: 'query', type: 'string', description: 'ISO 8601.' },
        updated_at_to: { in: 'query', type: 'string', description: 'ISO 8601.' },
        sort_by: { in: 'query', type: 'string', description: 'property:order, as settled_at:desc (the default).' },
        per_page: { in: 'query', type: 'integer', description: '100 by default, from 1 to 100; page times per_page stays within 10,000.' } },
      result: { transactions: [transaction] } },
    'transactions.get': { docs: `${ref}/transactions-statements/transactions/retrieve-a-transaction`, path: '/v2/transactions/{id}',
      notFound: 'null', params: id, result: { transaction } },
    'cards.list': { docs: `${ref}/cards/list-cards`, path: '/v2/cards', paging: 'cards', records: 'cards',
      params: { query: { in: 'query', type: 'string', description: 'Searches holder names, nickname, last digits and status.' },
        sort_by: { in: 'query', type: 'string', description: 'property:order, as status:asc (the default).' },
        per_page: { in: 'query', type: 'integer', description: '100 by default, at most 100.' } },
      result: { cards: [{ id: 'string', 'nickname?': 'string', 'status?': 'string', 'last_digits?': 'string', 'card_level?': 'string',
        'holder_id?': 'string', 'bank_account_id?': 'string', 'created_at?': 'string' }] } },
    'users.list': { docs: `${ref}/organization-accounts/memberships/list-memberships`, path: '/v2/memberships',
      paging: 'memberships', records: 'memberships', params: { per_page: { in: 'query', type: 'string' } },
      result: { memberships: [{ id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'role?': 'string',
        'status?': 'string', 'team_id?': 'string' }] } },
    'vendors.list': { docs: `${ref}/transfers/sepa-beneficiaries/index`, path: '/v2/sepa/beneficiaries', paging: 'beneficiaries',
      records: 'beneficiaries', params: { trusted: { in: 'query', type: 'boolean' },
        sort_by: { in: 'query', type: 'string', enum: ['updated_at:desc', 'updated_at:asc'] },
        per_page: { in: 'query', type: 'integer', description: '25 by default.' } },
      result: { beneficiaries: [beneficiary] } },
    'vendors.get': { docs: `${ref}/transfers/sepa-beneficiaries/show`, path: '/v2/sepa/beneficiaries/{id}', notFound: 'null',
      params: id, result: { beneficiary } },
  },
});
