import { defineProvider } from '../catalogue.js';

/** Invoice Ninja, on invoicing.co or the person's own server (reached only through the address guard unless the app
 * passes its own `fetch`): an API token in `X-API-TOKEN`; identify names the token's company. Lists page by number,
 * their count of pages in `meta.pagination`. No invoice is created here (a create's status is not stated, and its
 * actions send, mark sent or mark paid), and no client update: its PUT must carry every contact. */
const ref = 'https://api-docs.invoicing.co/#tag';
const client = { id: 'string', 'name?': 'string', 'number?': 'string', 'balance?': 'number', 'paid_to_date?': 'number',
  'is_deleted?': 'boolean', 'created_at?': 'number', 'updated_at?': 'number' } as const;
const invoice = { id: 'string', 'client_id?': 'string', 'number?': 'string', 'status_id?': 'string', 'date?': 'string',
  'due_date?': 'string', 'amount?': 'number', 'balance?': 'number' } as const;
const expense = { id: 'string', 'vendor_id?': 'string', 'client_id?': 'string', 'number?': 'string', 'amount?': 'number',
  'date?': 'string', 'payment_date?': 'string', 'updated_at?': 'number' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default.' } } as const;
const status = { status: { in: 'query', type: 'string', description: 'active, archived or deleted, comma separated.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const pages = { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.pagination.total_pages' } } as const;

export const invoiceninja = defineProvider({
  id: 'invoiceninja', name: 'Invoice Ninja', docs: 'https://api-docs.invoicing.co/',
  categories: ['finance'],
  fields: [{ name: 'host', title: 'Invoice Ninja host', default: 'invoicing.co',
    help: 'invoicing.co, or the host name of your own Invoice Ninja server, without https://, with its port if it is not 443 (ninja.example.com:8443). Invoice Ninja runs at a domain\'s root, never under a path. A server without HTTPS, or with a certificate that is not publicly trusted, cannot connect.' },
  { name: 'apiToken', title: 'API token', secret: true, help: 'Under Settings, Account Management, Integrations, then API tokens.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-token' } }],
  http: { baseUrl: 'https://{host}/api/v1', host: '*',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' }, retry: {} },
  // A single record's answer is shown at the root, while the `index` parameter says answers sit under `data`.
  identify: { request: { method: 'POST', path: '/companies/current' }, id: ['data.id', 'id'],
    name: ['data.settings.name', 'settings.name'] },
  paging: { pages },
  operations: {
    'clients.list': { docs: `${ref}/clients/operation/getClients`, path: '/clients', paging: 'pages', records: 'data',
      params: { name: { in: 'query', type: 'string' }, email: { in: 'query', type: 'string' }, number: { in: 'query', type: 'string' },
        filter: { in: 'query', type: 'string', description: 'Searches the name, the id number and the contacts\' names, emails and phones.' },
        ...status, ...perPage },
      result: { data: [client] } },
    'clients.get': { docs: `${ref}/clients/operation/showClient`, path: '/clients/{id}', params: id },
    // Creates a client and its contacts; nothing is sent to them.
    'clients.create': { docs: `${ref}/clients/operation/storeClient`, kind: 'write', method: 'POST', path: '/clients',
      params: { contacts: { in: 'body', required: true,
        type: [{ 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string' }] },
      country_id: { in: 'body', type: 'integer', description: 'The country\'s ISO 3166 number, such as 826.' },
      country_code: { in: 'body', type: 'string', description: 'The ISO 3166 two- or three-letter code, in place of country_id.' },
      name: { in: 'body', type: 'string' }, website: { in: 'body', type: 'string' }, phone: { in: 'body', type: 'string' },
      address1: { in: 'body', type: 'string' }, address2: { in: 'body', type: 'string' }, city: { in: 'body', type: 'string' },
      state: { in: 'body', type: 'string' }, postal_code: { in: 'body', type: 'string' }, vat_number: { in: 'body', type: 'string' },
      id_number: { in: 'body', type: 'string' }, private_notes: { in: 'body', type: 'string' } },
      anyOf: [['country_id'], ['country_code']] },
    'invoices.list': { docs: `${ref}/invoices/operation/getInvoices`, path: '/invoices', paging: 'pages', records: 'data',
      params: { status_id: { in: 'query', type: 'integer', description: '1 draft, 2 sent, 3 partial, 4 paid, 5 cancelled, 6 reversed.' },
        client_id: { in: 'query', type: 'string' }, number: { in: 'query', type: 'string' }, ...status, ...perPage },
      result: { data: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/operation/showInvoice`, path: '/invoices/{id}', params: id },
    'products.list': { docs: `${ref}/products/operation/getProducts`, path: '/products', paging: 'pages', records: 'data',
      params: { product_key: { in: 'query', type: 'string' }, filter: { in: 'query', type: 'string', description: 'A product name.' },
        ...status, ...perPage },
      result: { data: [{ id: 'string', 'product_key?': 'string', 'notes?': 'string', 'price?': 'number', 'cost?': 'number',
        'quantity?': 'number', 'updated_at?': 'integer' }] } },
    'taxRates.list': { docs: `${ref}/tax_rates/operation/getTaxRates`, path: '/tax_rates', paging: 'pages', records: 'data',
      params: perPage, result: { data: [{ id: 'string', 'name?': 'string', 'rate?': 'number', 'is_deleted?': 'boolean' }] } },
    'expenses.list': { docs: `${ref}/expenses/operation/getExpenses`, path: '/expenses', paging: 'pages', records: 'data',
      params: perPage, result: { data: [expense] } },
    'expenses.get': { docs: `${ref}/expenses/operation/showExpense`, path: '/expenses/{id}', params: id },
  },
});
