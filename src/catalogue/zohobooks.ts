import { defineProvider } from '../catalogue.js';

/** Zoho Books on OAuth 2, per data centre: the consent on accounts.zoho.com, the token requests on the person's Zoho
 * Accounts host, calls on the token answer's `api_domain`. Left out: the UAE, China and UK centres (no page pair names
 * both hosts), and the revoke. Every call names its organization
 * (`organization_id`, from `GET /organizations`). Nothing here sends, issues or pays anything. */
const ref = 'https://www.zoho.com/books/api/v3';
/** US, EU, IN, AU, JP, CA and SA: the accounts hosts the Zoho Accounts page lists, and Books' API host of each. */
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu', 'accounts.zoho.in', 'accounts.zoho.com.au', 'accounts.zoho.jp',
  'accounts.zohocloud.ca', 'accounts.zoho.sa'] as const;
const apis = ['www.zohoapis.com', 'www.zohoapis.eu', 'www.zohoapis.in', 'www.zohoapis.com.au', 'www.zohoapis.jp',
  'www.zohoapis.ca', 'www.zohoapis.sa'] as const;
const org = { organization_id: { in: 'query', type: 'string', required: true, description: 'An `organization_id` from GET /organizations.' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: 'Records per page.' } } as const;
// Zoho Books describes every id as a string ("a set of numeric characters") but its examples show some as bare numbers:
// those ids are 'unknown', so either form is read.
const contact = { contact_id: 'unknown', 'contact_name?': 'string', 'company_name?': 'string', 'contact_type?': 'string',
  'status?': 'string', 'email?': 'string', 'last_modified_time?': 'string' } as const;
const address = { 'attention?': 'string', 'address?': 'string', 'street2?': 'string', 'city?': 'string', 'state?': 'string',
  'zip?': 'string', 'country?': 'string', 'phone?': 'string' } as const;
const invoice = { invoice_id: 'unknown', 'invoice_number?': 'string', 'customer_id?': 'unknown', 'customer_name?': 'string',
  'status?': 'string', 'date?': 'string', 'due_date?': 'string', 'total?': 'number' } as const;
const bill = { bill_id: 'string', 'bill_number?': 'string', 'vendor_id?': 'string', 'vendor_name?': 'string', 'status?': 'string',
  'date?': 'string', 'due_date?': 'string', 'total?': 'number' } as const;
const more = 'page_context.has_more_page';

export const zohobooks = defineProvider({
  id: 'zohobooks', name: 'Zoho Books', docs: `${ref}/oauth/`,
  categories: ['finance'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com',
    help: 'The Zoho Accounts host of your data centre, by the domain you reach Zoho Books on: United States (.com) accounts.zoho.com, Europe (.eu) accounts.zoho.eu, India (.in) accounts.zoho.in, Australia (.com.au) accounts.zoho.com.au, Japan (.jp) accounts.zoho.jp, Canada (.ca) accounts.zohocloud.ca, Saudi Arabia (.sa) accounts.zoho.sa.' }],
  // The client is registered in Zoho's US centre, the consent host being the centre "where your app is registered"
  // (https://www.zoho.com/developer/oauth/web-server-apps/get-authorization-code.html): one registered in another
  // centre cannot use this entry. It enables Multi DC, its id common to all centres, its secret per centre (an app
  // passes the connection's centre's) unless one serves all: https://www.zoho.com/developer/oauth/multi-dc-support.html
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' },
    send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' },
    help: 'Its contact permission also lets it email and text your contacts, invite them to your client portal, add bank accounts and cards to them to collect their payments automatically, turn their automated payment reminders on or off, mark them inactive and merge them; its settings permission also reads your users, expense categories and currencies.' }],
  // settings.READ covers the organizations, items and taxes; the entry declares none of what the OAuth 2 help names.
  scopes: { default: ['ZohoBooks.contacts.READ', 'ZohoBooks.settings.READ', 'ZohoBooks.contacts.CREATE', 'ZohoBooks.invoices.READ',
    'ZohoBooks.accountants.READ', 'ZohoBooks.bills.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  // The API hosts first, so the kit's named host is one.
  // No revoke: Books' own page puts the token in the URL's query ("{Accounts_URL}/oauth/v2/token/revoke", its example
  // `…/token/revoke?token=…`: https://www.zoho.com/books/api/v3/oauth/), which no revoke an entry declares sends,
  // and Zoho Accounts' page disagrees on host and path: a form to "{accounts-server-url}/oauth/v2/revoke/token", the
  // host "where your app is registered": https://www.zoho.com/accounts/protocol/oauth/revoke-refresh-token.html
  http: { baseUrl: 'https://{apiDomain}/books/v3', host: [...apis, ...accounts] },
  errors: { detail: 'code' },
  // One login reaches every organization it belongs to: a credential check, no account id.
  identify: { request: { path: '/organizations' } },
  // Invoices and accounts end on the first empty page: their examples hold no `page_context`, or a list of one.
  paging: { contacts: { kind: 'page', send: { query: 'page' }, list: 'contacts', more: 'page_context.has_more_page' },
    invoices: { kind: 'page', send: { query: 'page' }, list: 'invoices' },
    accounts: { kind: 'page', send: { query: 'page' }, list: 'chartofaccounts' },
    bills: { kind: 'page', send: { query: 'page' }, list: 'bills', more },
    items: { kind: 'page', send: { query: 'page' }, list: 'items', more },
    taxes: { kind: 'page', send: { query: 'page' }, list: 'taxes', more } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/`, path: '/contacts', paging: 'contacts', records: 'contacts',
      params: { organization_id: { in: 'query', type: 'string', required: true, description: 'An `organization_id` from GET /organizations.' },
        contact_type: { in: 'query', type: 'string', enum: ['customer', 'vendor'] },
        per_page: { in: 'query', type: 'integer', description: 'Records per page.' } },
      result: { contacts: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/`, path: '/contacts/{contact_id}',
      params: { contact_id: { in: 'path', type: 'string', required: true }, ...org }, result: { contact } },
    // Creates a customer or a vendor with its names and addresses; it reaches no one.
    'contacts.create': { docs: `${ref}/contacts/`, kind: 'write', method: 'POST', path: '/contacts',
      params: { ...org, contact_name: { in: 'body', type: 'string', required: true },
        company_name: { in: 'body', type: 'string' }, contact_type: { in: 'body', type: 'string', enum: ['customer', 'vendor'] },
        website: { in: 'body', type: 'string' }, billing_address: { in: 'body', type: address },
        shipping_address: { in: 'body', type: address }, notes: { in: 'body', type: 'string' } },
      result: { contact } },
    'invoices.list': { docs: `${ref}/invoices/`, path: '/invoices', paging: 'invoices', records: 'invoices',
      params: { ...org, customer_id: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['sent', 'draft', 'overdue', 'paid', 'void', 'unpaid', 'partially_paid', 'viewed'] },
        ...perPage },
      result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/`, path: '/invoices/{invoice_id}',
      params: { invoice_id: { in: 'path', type: 'string', required: true }, ...org }, result: { invoice } },
    'accounts.list': { docs: `${ref}/chart-of-accounts/`, path: '/chartofaccounts', paging: 'accounts', records: 'chartofaccounts',
      params: { ...org, ...perPage },
      result: { chartofaccounts: [{ account_id: 'string', 'account_name?': 'string', 'account_code?': 'string', 'account_type?': 'string',
        'is_active?': 'boolean', 'parent_account_id?': 'string', 'last_modified_time?': 'string' }] } },
    'bills.list': { docs: `${ref}/bills/`, path: '/bills', paging: 'bills', records: 'bills',
      params: { ...org, vendor_id: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['paid', 'open', 'overdue', 'void', 'partially_paid'] }, ...perPage },
      result: { bills: [bill] } },
    'bills.get': { docs: `${ref}/bills/`, path: '/bills/{bill_id}',
      params: { bill_id: { in: 'path', type: 'string', required: true }, ...org }, result: { bill } },
    'items.list': { docs: `${ref}/items/`, path: '/items', paging: 'items', records: 'items', params: { ...org, ...perPage },
      result: { items: [{ item_id: 'unknown', 'name?': 'string', 'status?': 'string', 'description?': 'string', 'rate?': 'number',
        'sku?': 'string', 'product_type?': 'string', 'tax_id?': 'unknown' }] } },
    'taxes.list': { docs: `${ref}/taxes/`, path: '/settings/taxes', paging: 'taxes', records: 'taxes', params: { ...org, ...perPage },
      result: { taxes: [{ tax_id: 'string', 'tax_name?': 'string', 'tax_percentage?': 'number', 'tax_type?': 'string',
        'is_default_tax?': 'boolean' }] } },
  },
});
