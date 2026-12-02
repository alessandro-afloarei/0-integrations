import { defineProvider } from '../catalogue.js';

/** FreshBooks on OAuth 2, a self-serve app (an App Store listing is reviewed). The account is the first business
 * membership's accounting account: its id is saved and fills the base. Token requests are sent as JSON, as FreshBooks'
 * samples send them. An invoice create is a draft (the entry offers no status): it sends and charges nothing. The
 * webhook signs re-serialised parameters, so it is not declared. */
const ref = 'https://www.freshbooks.com/api';
const money = { 'amount?': 'string', 'code?': 'string' } as const;
const client = { id: 'integer', 'fname?': 'string', 'lname?': 'string', 'organization?': 'string', 'email?': 'string',
  'currency_code?': 'string', 'vis_state?': 'integer', 'updated?': 'string' } as const;
const invoice = { id: 'integer', 'invoice_number?': 'string', 'customerid?': 'integer', 'create_date?': 'string', 'due_date?': 'string',
  'v3_status?': 'string', 'amount?': money, 'updated?': 'string' } as const;
const bill = { id: 'integer', 'bill_number?': 'string', 'status?': 'string', 'issue_date?': 'string', 'due_date?': 'string',
  'currency_code?': 'string', 'amount?': money, 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'At most 100.' } } as const;
const page = { kind: 'page', send: { query: 'page' } } as const;
const clientBody = { client: { in: 'body', required: true, type: { 'fname?': 'string', 'lname?': 'string', 'organization?': 'string',
  'email?': 'string', 'bus_phone?': 'string', 'mob_phone?': 'string', 'p_street?': 'string', 'p_street2?': 'string', 'p_city?': 'string',
  'p_province?': 'string', 'p_code?': 'string', 'p_country?': 'string', 'currency_code?': 'string', 'note?': 'string' } } } as const;

export const freshbooks = defineProvider({
  id: 'freshbooks', name: 'FreshBooks', docs: `${ref}/authentication`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.freshbooks.com/oauth/authorize/', tokenUrl: 'https://api.freshbooks.com/auth/oauth/token',
    json: true, authorizeParams: { response_type: 'code' },
    // A refresh follows the exchange's template, its `redirect_uri` included (the page's "same template").
    repeat: ['redirect_uri'],
    help: 'Its client and invoice permissions let it change clients and invoices in any way, archiving and deleting included, and mark an invoice as sent or email it to its recipients.' }],
  // Each object's read and write scopes, beside the profile scope /users/me needs:
  // https://www.freshbooks.com/api/scopes. The entry declares none of what the OAuth 2 help names.
  scopes: { default: ['user:profile:read', 'user:clients:read', 'user:clients:write', 'user:invoices:read', 'user:invoices:write',
    'user:bills:read', 'user:billable_items:read', 'user:taxes:read'] },
  // "Revoking a Bearer/Refresh Token": the token requests' JSON, the client in it; the refresh token first (RFC 7009
  // §2.1): https://www.freshbooks.com/api/authentication
  revoke: { url: 'https://api.freshbooks.com/auth/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.freshbooks.com/accounting/account/{accountId}', bases: { api: 'https://api.freshbooks.com' } },
  // https://www.freshbooks.com/api/identity_model
  identify: { request: { base: 'api', path: '/auth/api/v1/users/me' }, id: 'response.business_memberships.0.business.account_id',
    name: 'response.business_memberships.0.business.name' },
  save: { accountId: 'response.business_memberships.0.business.account_id' },
  // Pages from 1; a page past the last answers an empty list: https://www.freshbooks.com/api/parameters
  paging: {
    clients: { ...page, list: 'response.result.clients' }, invoices: { ...page, list: 'response.result.invoices' },
    bills: { ...page, list: 'response.result.bills' }, items: { ...page, list: 'response.result.items' },
    taxes: { ...page, list: 'response.result.taxes' },
  },
  operations: {
    'clients.list': { docs: `${ref}/clients`, path: '/users/clients', paging: 'clients', records: 'response.result.clients',
      params: { 'search[email]': { in: 'query', type: 'string', description: 'Matches the exact email.' }, ...perPage },
      result: { response: { result: { clients: [client] } } } },
    'clients.get': { docs: `${ref}/clients`, path: '/users/clients/{clientId}',
      params: { clientId: { in: 'path', type: 'integer', required: true } }, result: { response: { result: { client } } } },
    // Creates a client; it reaches no one.
    'clients.create': { docs: `${ref}/clients`, kind: 'write', method: 'POST', path: '/users/clients', params: clientBody,
      result: { response: { result: { client } } } },
    'invoices.list': { docs: `${ref}/invoices`, path: '/invoices/invoices', paging: 'invoices', records: 'response.result.invoices',
      params: { 'search[customerid]': { in: 'query', type: 'integer', description: 'Matches the exact client id.' },
        'search[v3_status]': { in: 'query', type: 'string', description: 'Matches the exact v3 status, such as draft or paid.' }, ...perPage },
      result: { response: { result: { invoices: [invoice] } } } },
    'invoices.get': { docs: `${ref}/invoices`, path: '/invoices/invoices/{invoiceId}',
      params: { invoiceId: { in: 'path', type: 'integer', required: true } }, result: { response: { result: { invoice } } } },
    // Creates an invoice in Draft status: it is not emailed, not marked as sent and charges no saved card.
    'invoices.create': { docs: `${ref}/invoices`, kind: 'write', method: 'POST', path: '/invoices/invoices',
      params: { invoice: { in: 'body', required: true,
        description: 'customerid and create_date (YYYY-MM-DD) are required; a line unit_cost is an amount string and a currency code.',
        type: { customerid: 'integer', create_date: 'string', 'invoice_number?': 'string', 'currency_code?': 'string', 'notes?': 'string',
          'terms?': 'string', 'po_number?': 'string', 'due_offset_days?': 'integer',
          'lines?': [{ 'name?': 'string', 'description?': 'string', 'qty?': 'number', 'unit_cost?': money, 'taxName1?': 'string',
            'taxAmount1?': 'number', 'taxName2?': 'string', 'taxAmount2?': 'number' }] } } },
      result: { response: { result: { invoice } } } },
    'bills.list': { docs: `${ref}/bills`, path: '/bills/bills', paging: 'bills', records: 'response.result.bills', params: perPage,
      result: { response: { result: { bills: [bill] } } } },
    'bills.get': { docs: `${ref}/bills`, path: '/bills/bills/{billId}',
      params: { billId: { in: 'path', type: 'integer', required: true } }, result: { response: { result: { bill } } } },
    'items.list': { docs: `${ref}/items`, path: '/items/items', paging: 'items', records: 'response.result.items', params: perPage,
      result: { response: { result: { items: [{ id: 'integer', 'name?': 'string', 'description?': 'string', 'sku?': 'string',
        'unit_cost?': money, 'vis_state?': 'integer', 'updated?': 'string' }] } } } },
    'taxes.list': { docs: `${ref}/taxes`, path: '/taxes/taxes', paging: 'taxes', records: 'response.result.taxes', params: perPage,
      result: { response: { result: { taxes: [{ id: 'integer', 'name?': 'string', 'number?': 'string', 'amount?': 'string',
        'compound?': 'boolean', 'updated?': 'string' }] } } } },
  },
});
