import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://www.zoho.com/books/api/v3';
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu', 'accounts.zoho.in', 'accounts.zoho.com.au', 'accounts.zoho.jp', 'accounts.zohocloud.ca', 'accounts.zoho.sa'] as const;
const apis = ['www.zohoapis.com', 'www.zohoapis.eu', 'www.zohoapis.in', 'www.zohoapis.com.au', 'www.zohoapis.jp', 'www.zohoapis.ca', 'www.zohoapis.sa'] as const;
const org = { organization_id: { in: 'query', type: 'string', required: true, description: 'An `organization_id` from GET /organizations.' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'Records per page.' } } as const;
const contact = { contact_id: 'unknown', 'contact_name?': 'string', 'company_name?': 'string', 'contact_type?': 'string', 'status?': 'string', 'email?': 'string', 'last_modified_time?': 'string' } as const;
const address = { 'attention?': 'string', 'address?': 'string', 'street2?': 'string', 'city?': 'string', 'state?': 'string', 'zip?': 'string', 'country?': 'string', 'phone?': 'string' } as const;
const invoice = { invoice_id: 'unknown', 'invoice_number?': 'string', 'customer_id?': 'unknown', 'customer_name?': 'string', 'status?': 'string', 'date?': 'string', 'due_date?': 'string', 'total?': 'number' } as const;
const bill = { bill_id: 'string', 'bill_number?': 'string', 'vendor_id?': 'string', 'vendor_name?': 'string', 'status?': 'string', 'date?': 'string', 'due_date?': 'string', 'total?': 'number' } as const;
const more = 'page_context.has_more_page';
export const zohobooks = defineProvider({
  id: 'zohobooks', name: 'Zoho Books', docs: `${ref}/oauth/`, categories: ['finance'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com', help: 'The Zoho Accounts host of your data centre, by the domain you reach Zoho Books on: United States (.com) accounts.zoho.com, Europe (.eu) accounts.zoho.eu, India (.in) accounts.zoho.in, Australia (.com.au) accounts.zoho.com.au, Japan (.jp) accounts.zoho.jp, Canada (.ca) accounts.zohocloud.ca, Saudi Arabia (.sa) accounts.zoho.sa.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token', scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' }, send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' }, help: 'Its contact permission also lets it email and text your contacts, invite them to your client portal, add bank accounts and cards to them to collect their payments automatically, turn their automated payment reminders on or off, mark them inactive and merge them; its settings permission also reads your users, expense categories and currencies.' }],
  scopes: { default: ['ZohoBooks.contacts.READ', 'ZohoBooks.settings.READ', 'ZohoBooks.contacts.CREATE', 'ZohoBooks.invoices.READ', 'ZohoBooks.accountants.READ', 'ZohoBooks.bills.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  http: { baseUrl: 'https://{apiDomain}/books/v3', host: [...apis, ...accounts] },
  errors: { detail: 'code' },
  identify: { request: { path: '/organizations' } },
  paging: { contacts: { kind: 'page', send: { query: 'page' }, list: 'contacts', more: 'page_context.has_more_page' }, invoices: { kind: 'page', send: { query: 'page' }, list: 'invoices' }, accounts: { kind: 'page', send: { query: 'page' }, list: 'chartofaccounts' }, bills: { kind: 'page', send: { query: 'page' }, list: 'bills', more }, items: { kind: 'page', send: { query: 'page' }, list: 'items', more }, taxes: { kind: 'page', send: { query: 'page' }, list: 'taxes', more } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/`, path: '/contacts', paging: 'contacts', records: 'contacts', params: { organization_id: { in: 'query', type: 'string', required: true, description: 'An `organization_id` from GET /organizations.' }, contact_type: { in: 'query', type: 'string', enum: ['customer', 'vendor'] }, per_page: { in: 'query', type: 'integer', description: 'Records per page.' } }, result: { contacts: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/`, path: '/contacts/{contact_id}', params: { contact_id: pathStr, ...org }, result: { contact } },
    'contacts.create': { docs: `${ref}/contacts/`, kind: 'write', method: 'POST', path: '/contacts', params: { ...org, contact_name: bodyReq, company_name: bodyStr, contact_type: { in: 'body', type: 'string', enum: ['customer', 'vendor'] }, website: bodyStr, billing_address: { in: 'body', type: address }, shipping_address: { in: 'body', type: address }, notes: bodyStr }, result: { contact } },
    'invoices.list': { docs: `${ref}/invoices/`, path: '/invoices', paging: 'invoices', records: 'invoices', params: { ...org, customer_id: queryStr, status: { in: 'query', type: 'string', enum: ['sent', 'draft', 'overdue', 'paid', 'void', 'unpaid', 'partially_paid', 'viewed'] }, ...perPage }, result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/`, path: '/invoices/{invoice_id}', params: { invoice_id: pathStr, ...org }, result: { invoice } },
    'accounts.list': { docs: `${ref}/chart-of-accounts/`, path: '/chartofaccounts', paging: 'accounts', records: 'chartofaccounts', params: { ...org, ...perPage }, result: { chartofaccounts: [{ account_id: 'string', 'account_name?': 'string', 'account_code?': 'string', 'account_type?': 'string', 'is_active?': 'boolean', 'parent_account_id?': 'string', 'last_modified_time?': 'string' }] } },
    'bills.list': { docs: `${ref}/bills/`, path: '/bills', paging: 'bills', records: 'bills', params: { ...org, vendor_id: queryStr, status: { in: 'query', type: 'string', enum: ['paid', 'open', 'overdue', 'void', 'partially_paid'] }, ...perPage }, result: { bills: [bill] } },
    'bills.get': { docs: `${ref}/bills/`, path: '/bills/{bill_id}', params: { bill_id: pathStr, ...org }, result: { bill } },
    'items.list': { docs: `${ref}/items/`, path: '/items', paging: 'items', records: 'items', params: { ...org, ...perPage }, result: { items: [{ item_id: 'unknown', 'name?': 'string', 'status?': 'string', 'description?': 'string', 'rate?': 'number', 'sku?': 'string', 'product_type?': 'string', 'tax_id?': 'unknown' }] } },
    'taxes.list': { docs: `${ref}/taxes/`, path: '/settings/taxes', paging: 'taxes', records: 'taxes', params: { ...org, ...perPage }, result: { taxes: [{ tax_id: 'string', 'tax_name?': 'string', 'tax_percentage?': 'number', 'tax_type?': 'string', 'is_default_tax?': 'boolean' }] } },
  },
});
