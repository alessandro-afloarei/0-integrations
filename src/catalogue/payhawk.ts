import { defineProvider } from '../catalogue.js';

/** Payhawk: an account's API key, on the main API URL its page states (https://payhawk.com/integration/api); its help
 * article names the headers, the Account ID and paging: https://payhawk.com/help/overview-of-the-payhawk-developer-api.
 * A 429 carries `Retry-After` past 15 requests a second. Lists skip `$skip` records and end at `total`. */
const supplier = { id: 'string', 'name?': 'string', 'countryCode?': 'string', 'status?': 'string', 'contactName?': 'string',
  'contactEmail?': 'string', 'contactPhone?': 'string', 'address?': 'string' } as const;
const expense = { id: 'string', 'title?': 'string', 'type?': 'string', 'status?': 'string', 'isPaid?': 'boolean',
  'createdAt?': 'string', 'settledAt?': 'string', 'reconciliation?': { 'totalAmount?': 'number', 'currency?': 'string' } } as const;
const fundAccount = { id: 'string', 'currency?': 'string', 'type?': 'string', 'status?': 'string',
  'balance?': { 'availableAmount?': 'number', 'reservedAmount?': 'number' } } as const;
const filter = { $filter: { in: 'query', type: 'string', description: 'A JSON filter expression, as text.' } } as const;
const take = { $take: { in: 'query', type: 'integer', description: 'At most this many records a page.' } } as const;
const written = { contactName: { in: 'body', type: 'string' }, contactEmail: { in: 'body', type: 'string' },
  contactPhone: { in: 'body', type: 'string' }, address: { in: 'body', type: 'string' },
  countryCode: { in: 'body', type: 'string', description: 'The short code of its country.' },
  postalAddress: { in: 'body', type: { 'address?': 'string', 'address2?': 'string', 'city?': 'string', 'state?': 'string',
    'postalCode?': 'string' }, description: 'Replaces the stored address whole: parts left out are cleared.' } } as const;
const supplierId = { supplierId: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developers.payhawk.com/#';

export const payhawk = defineProvider({
  id: 'payhawk', name: 'Payhawk', docs: 'https://payhawk.com/help/overview-of-the-payhawk-developer-api',
  categories: ['finance'],
  fields: [{ name: 'accountId', title: 'Account ID',
    help: 'The account parameter of your Payhawk Web Portal address, as payhawk_demo_6fc0db9a in https://portal.payhawk.com/?account=payhawk_demo_6fc0db9a.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'Made in the Payhawk Web Portal under Settings, Integrations, Available integrations, API connection, by a Payhawk Administrator or IT Administrator. Choose Full access: a Read-only key cannot create or update suppliers.' }],
  auth: [{ kind: 'key', send: { header: 'x-payhawk-apikey' } }],
  // The 429's `Retry-After` and each answer's `code`: the API definition at https://developers.payhawk.com/
  http: { baseUrl: 'https://api.payhawk.io/api/v3/accounts/{accountId}', retry: {} },
  identify: { request: {}, id: 'id', name: 'name' },
  errors: { detail: 'code' },
  paging: { skip: { kind: 'offset', send: { query: '$skip' }, list: 'items', total: { entries: 'total' } } },
  operations: {
    'accounts.list': { docs: `${ref}/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts`, path: '/fund-accounts',
      result: { items: [fundAccount] } },
    'accounts.get': { docs: `${ref}/Fund%20Accounts/get_api_v3_accounts__accountId__fund_accounts__fundAccountId_`,
      path: '/fund-accounts/{fundAccountId}', notFound: 'null',
      params: { fundAccountId: { in: 'path', type: 'string', required: true } }, result: fundAccount },
    'expenses.list': { docs: `${ref}/Expenses/get_api_v3_accounts__accountId__expenses`, path: '/expenses', paging: 'skip',
      records: 'items', params: { ...filter, $orderBy: { in: 'query', type: 'string', description: 'A JSON sort expression, as text.' },
        $take: { in: 'query', type: 'integer', description: '1000 by default, at most 10000.' } },
      result: { items: [expense] } },
    'expenses.get': { docs: `${ref}/Expenses/get_api_v3_accounts__accountId__expenses__expenseId_`, path: '/expenses/{expenseId}',
      notFound: 'null', params: { expenseId: { in: 'path', type: 'string', required: true } }, result: expense },
    'cards.list': { docs: `${ref}/Cards/get_api_v3_accounts__accountId__cards`, path: '/cards', paging: 'skip', records: 'items',
      params: { ...filter, ...take },
      result: { items: [{ id: 'string', 'name?': 'string', 'userId?': 'string', 'fundAccountId?': 'string', 'status?': 'string',
        'currency?': 'string', 'isPhysical?': 'boolean', 'lastDigits?': 'string' }] } },
    'users.list': { docs: `${ref}/Accounts/get_api_v3_accounts__accountId__users`, path: '/users', params: filter,
      result: { items: [{ id: 'string', 'email?': 'string', 'firstName?': 'string', 'lastName?': 'string', 'role?': 'string',
        'createdAt?': 'string', 'externalId?': 'string' }] } },
    'suppliers.list': { docs: `${ref}/Suppliers/get_api_v3_accounts__accountId__suppliers`, path: '/suppliers', paging: 'skip',
      records: 'items', params: { $filter: { in: 'query', type: 'string',
        description: 'A JSON filter expression, as text; active suppliers when left out.' }, ...take },
      result: { items: [supplier] } },
    'suppliers.get': { docs: `${ref}/Suppliers/get_api_v3_accounts__accountId__suppliers__supplierId_`,
      path: '/suppliers/{supplierId}', notFound: 'null', params: supplierId, result: supplier },
    // Adds a supplier with its contact and address; no bank account is offered, and it pays no one.
    'suppliers.create': { docs: `${ref}/Suppliers/post_api_v3_accounts__accountId__suppliers`, method: 'POST', path: '/suppliers',
      kind: 'write', params: { name: { in: 'body', type: 'string', required: true }, ...written }, result: supplier },
    // Changes a supplier's name, contact and address only.
    'suppliers.update': { docs: `${ref}/Suppliers/patch_api_v3_accounts__accountId__suppliers__supplierId_`, method: 'PATCH',
      path: '/suppliers/{supplierId}', kind: 'write',
      params: { ...supplierId, name: { in: 'body', type: 'string' }, ...written }, result: supplier },
  },
});
