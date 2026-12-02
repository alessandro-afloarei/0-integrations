import { defineProvider } from '../catalogue.js';

/** Harvest (API v2) on OAuth 2, a self-serve app made in Harvest ID's Developers section; register it for Harvest
 * alone. Its account is the first the grant reaches, whose id is saved and sent as `Harvest-Account-Id`; the personal
 * access token, second and for your own scripts, sends the account id typed beside it. `User-Agent` names the client
 * and a 429 states its wait: https://help.getharvest.com/api-v2/introduction/overview/general/ */
const ref = 'https://help.getharvest.com/api-v2';
const client = { id: 'integer', 'name?': 'string', 'is_active?': 'boolean', 'address?': 'string', 'currency?': 'string',
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const invoice = { id: 'integer', 'client?': { 'id?': 'integer', 'name?': 'string' }, 'number?': 'string', 'subject?': 'string',
  'state?': 'string', 'issue_date?': 'string', 'due_date?': 'string', 'updated_at?': 'string' } as const;
const expense = { id: 'integer', 'client?': { 'id?': 'integer', 'name?': 'string' }, 'notes?': 'string', 'spent_date?': 'string',
  'approval_status?': 'string', 'is_billed?': 'boolean', 'expense_category?': { 'id?': 'integer', 'name?': 'string' }, 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '1 to 2000.' } } as const;
const range = { from: { in: 'query', type: 'string', description: 'YYYY-MM-DD, on or after.' },
  to: { in: 'query', type: 'string', description: 'YYYY-MM-DD, on or before.' },
  updated_since: { in: 'query', type: 'string', description: 'An ISO 8601 date and time.' } } as const;
const written = { address: { in: 'body', type: 'string', description: 'The physical address; may hold new lines.' },
  currency: { in: 'body', type: 'string', description: "The client's currency code; the company's by default." } } as const;

export const harvest = defineProvider({
  id: 'harvest', name: 'Harvest', docs: `${ref}/authentication-api/authentication/authentication/`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.getharvest.com/oauth2/authorize', tokenUrl: 'https://id.getharvest.com/api/v2/oauth2/token',
    authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'accountId', title: 'Account ID', help: 'One of the account IDs Harvest ID lists with your token.' },
    { name: 'accessToken', title: 'Personal access token', secret: true,
      help: 'For your own account: a personal access token from the Developers section of Harvest ID. It reaches all your accounts.' }],
  // The company of the account the token is sent for; the account is the id typed, as OAuth 2's is the one it saves.
  identify: { request: { path: '/company' }, id: '{connection.accountId}', name: 'name' }, save: {} }],
  // The app's access (Harvest, one account or several) is chosen when it is registered; the request names no scope.
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call (only a person revokes a Personal Access Token): https://help.getharvest.com/api-v2/authentication-api/authentication/authentication/
  http: { baseUrl: 'https://api.harvestapp.com/v2', bases: { id: 'https://id.getharvest.com' },
    headers: { 'harvest-account-id': '{accountId}', 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' },
    retry: {} },
  identify: { request: { base: 'id', path: '/api/v2/accounts' }, id: 'accounts.0.id', name: 'accounts.0.name' },
  save: { accountId: 'accounts.0.id' },
  // The `links.next` URL each list answers: https://help.getharvest.com/api-v2/introduction/overview/pagination/
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'clients.list': { docs: `${ref}/clients-api/clients/clients/`, path: '/clients', paging: 'next', records: 'clients',
      params: { is_active: { in: 'query', type: 'boolean' }, updated_since: range.updated_since, ...perPage }, result: { clients: [client] } },
    'clients.get': { docs: `${ref}/clients-api/clients/clients/`, path: '/clients/{clientId}', notFound: 'null',
      params: { clientId: { in: 'path', type: 'integer', required: true } }, result: client },
    // Creates a client; it reaches no one.
    'clients.create': { docs: `${ref}/clients-api/clients/clients/`, kind: 'write', method: 'POST', path: '/clients',
      params: { name: { in: 'body', type: 'string', required: true }, ...written }, result: client },
    // Changes the fields given; the others are left unchanged.
    'clients.update': { docs: `${ref}/clients-api/clients/clients/`, kind: 'write', method: 'PATCH', path: '/clients/{clientId}',
      params: { clientId: { in: 'path', type: 'integer', required: true }, name: { in: 'body', type: 'string' }, ...written }, result: client },
    'invoices.list': { docs: `${ref}/invoices-api/invoices/invoices/`, path: '/invoices', paging: 'next', records: 'invoices',
      params: { client_id: { in: 'query', type: 'integer' },
        state: { in: 'query', type: 'string', enum: ['draft', 'open', 'paid', 'closed'] }, ...range, ...perPage },
      result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices-api/invoices/invoices/`, path: '/invoices/{invoiceId}', notFound: 'null',
      params: { invoiceId: { in: 'path', type: 'integer', required: true } }, result: invoice },
    'expenses.list': { docs: `${ref}/expenses-api/expenses/expenses/`, path: '/expenses', paging: 'next', records: 'expenses',
      params: { client_id: { in: 'query', type: 'integer' }, is_billed: { in: 'query', type: 'boolean' },
        approval_status: { in: 'query', type: 'string', enum: ['unsubmitted', 'submitted', 'approved'] }, ...range, ...perPage },
      result: { expenses: [expense] } },
    'expenses.get': { docs: `${ref}/expenses-api/expenses/expenses/`, path: '/expenses/{expenseId}', notFound: 'null',
      params: { expenseId: { in: 'path', type: 'integer', required: true } }, result: expense },
  },
});
