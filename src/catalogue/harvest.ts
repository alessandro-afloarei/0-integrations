import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathInt, queryBool, queryInt } from '../catalogue-helpers.js';
const ref = 'https://help.getharvest.com/api-v2';
const client = { id: 'integer', 'name?': 'string', 'is_active?': 'boolean', 'address?': 'string', 'currency?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const invoice = { id: 'integer', 'client?': { 'id?': 'integer', 'name?': 'string' }, 'number?': 'string', 'subject?': 'string', 'state?': 'string', 'issue_date?': 'string', 'due_date?': 'string', 'updated_at?': 'string' } as const;
const expense = { id: 'integer', 'client?': { 'id?': 'integer', 'name?': 'string' }, 'notes?': 'string', 'spent_date?': 'string', 'approval_status?': 'string', 'is_billed?': 'boolean', 'expense_category?': { 'id?': 'integer', 'name?': 'string' }, 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '1 to 2000.' } } as const;
const range = { from: { in: 'query', type: 'string', description: 'YYYY-MM-DD, on or after.' }, to: { in: 'query', type: 'string', description: 'YYYY-MM-DD, on or before.' }, updated_since: { in: 'query', type: 'string', description: 'An ISO 8601 date and time.' } } as const;
const written = { address: { in: 'body', type: 'string', description: 'The physical address; may hold new lines.' }, currency: { in: 'body', type: 'string', description: "The client's currency code; the company's by default." } } as const;
export const harvest = defineProvider({
  id: 'harvest', name: 'Harvest', docs: `${ref}/authentication-api/authentication/authentication/`, categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.getharvest.com/oauth2/authorize', tokenUrl: 'https://id.getharvest.com/api/v2/oauth2/token', authorizeParams: { response_type: 'code' } }, { kind: 'key', fields: [{ name: 'accountId', title: 'Account ID', help: 'One of the account IDs Harvest ID lists with your token.' }, { name: 'accessToken', title: 'Personal access token', secret: true, help: 'For your own account: a personal access token from the Developers section of Harvest ID. It reaches all your accounts.' }], identify: { request: { path: '/company' }, id: '{connection.accountId}', name: 'name' }, save: {} }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.harvestapp.com/v2', bases: { id: 'https://id.getharvest.com' }, headers: { 'harvest-account-id': '{accountId}', 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' }, retry: {} },
  identify: { request: { base: 'id', path: '/api/v2/accounts' }, id: 'accounts.0.id', name: 'accounts.0.name' },
  save: { accountId: 'accounts.0.id' },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'clients.list': { docs: `${ref}/clients-api/clients/clients/`, path: '/clients', paging: 'next', records: 'clients', params: { is_active: queryBool, updated_since: range.updated_since, ...perPage }, result: { clients: [client] } },
    'clients.get': { docs: `${ref}/clients-api/clients/clients/`, path: '/clients/{clientId}', notFound: 'null', params: { clientId: pathInt }, result: client },
    'clients.create': { docs: `${ref}/clients-api/clients/clients/`, kind: 'write', method: 'POST', path: '/clients', params: { name: bodyReq, ...written }, result: client },
    'clients.update': { docs: `${ref}/clients-api/clients/clients/`, kind: 'write', method: 'PATCH', path: '/clients/{clientId}', params: { clientId: pathInt, name: bodyStr, ...written }, result: client },
    'invoices.list': { docs: `${ref}/invoices-api/invoices/invoices/`, path: '/invoices', paging: 'next', records: 'invoices', params: { client_id: queryInt, state: { in: 'query', type: 'string', enum: ['draft', 'open', 'paid', 'closed'] }, ...range, ...perPage }, result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices-api/invoices/invoices/`, path: '/invoices/{invoiceId}', notFound: 'null', params: { invoiceId: pathInt }, result: invoice },
    'expenses.list': { docs: `${ref}/expenses-api/expenses/expenses/`, path: '/expenses', paging: 'next', records: 'expenses', params: { client_id: queryInt, is_billed: queryBool, approval_status: { in: 'query', type: 'string', enum: ['unsubmitted', 'submitted', 'approved'] }, ...range, ...perPage }, result: { expenses: [expense] } },
    'expenses.get': { docs: `${ref}/expenses-api/expenses/expenses/`, path: '/expenses/{expenseId}', notFound: 'null', params: { expenseId: pathInt }, result: expense },
  },
});
