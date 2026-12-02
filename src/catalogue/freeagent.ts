import { defineProvider } from '../catalogue.js';

/** The live and sandbox servers: "To use the sandbox API change the server": https://dev.freeagent.com/docs/oauth */
const hosts = ['api.freeagent.com', 'api.sandbox.freeagent.com'] as const;

/** FreeAgent: OAuth 2 on the live or sandbox server, the app registered at the FreeAgent Developer Dashboard; the
 * account is the company (https://dev.freeagent.com/docs/company). Lists page by `Link`; a 429 lasts until its limit
 * expires (120 requests a minute, 3,600 an hour per user): https://dev.freeagent.com/docs/introduction. An invoice is
 * always created as a draft, its emails off; emailing, marking sent and taking payment are left out. */
const ref = 'https://dev.freeagent.com/docs';
const contact = { url: 'string', 'first_name?': 'string', 'last_name?': 'string', 'organisation_name?': 'string',
  'email?': 'string', 'status?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const written = { 'first_name?': 'string', 'last_name?': 'string', 'organisation_name?': 'string', 'email?': 'string',
  'billing_email?': 'string', 'phone_number?': 'string', 'mobile?': 'string', 'address1?': 'string', 'address2?': 'string',
  'address3?': 'string', 'town?': 'string', 'region?': 'string', 'postcode?': 'string', 'country?': 'string' } as const;
const invoice = { url: 'string', 'contact?': 'string', 'reference?': 'string', 'status?': 'string', 'dated_on?': 'string',
  'due_on?': 'string', 'total_value?': 'string', 'updated_at?': 'string' } as const;
const bill = { url: 'string', 'contact?': 'string', 'reference?': 'string', 'status?': 'string', 'dated_on?': 'string',
  'due_on?': 'string', 'total_value?': 'string', 'updated_at?': 'string' } as const;
const category = { url: 'string', 'description?': 'string', 'nominal_code?': 'string', 'group_description?': 'string' } as const;
const id = { id: { in: 'path', type: 'integer', required: true, description: 'The number that ends the record\'s url.' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '25 by default, at most 100.' } } as const;
const updatedSince = { updated_since: { in: 'query', type: 'string', description: 'An ISO 8601 date and time.' } } as const;

export const freeagent = defineProvider({
  id: 'freeagent', name: 'FreeAgent', docs: `${ref}/oauth`,
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.freeagent.com',
    help: 'Live, or the sandbox for testing.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{apiHost}/v2/approve_app', tokenUrl: 'https://{apiHost}/v2/token_endpoint',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' },
    help: 'It can read and change whatever your FreeAgent user permissions allow.' }],
  // No scope is named on any page.
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call: https://dev.freeagent.com/docs/oauth
  http: { baseUrl: 'https://{apiHost}/v2', host: hosts,
    headers: { accept: 'application/json', 'content-type': 'application/json',
      'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' },
    retry: { onlyStated: true } },
  identify: { request: { path: '/company' }, id: 'company.id', name: 'company.name' },
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts`, path: '/contacts', paging: 'link', records: 'contacts',
      params: { view: { in: 'query', type: 'string', description: 'active (the default), all, clients, suppliers, hidden and others.' },
        sort: { in: 'query', type: 'string', description: 'name (the default), created_at or updated_at; a leading - descends.' },
        ...updatedSince, ...perPage },
      result: { contacts: [contact] } },
    'contacts.get': { docs: `${ref}/contacts`, path: '/contacts/{id}', params: id, result: { contact } },
    // Creates a contact; nothing is sent to it.
    'contacts.create': { docs: `${ref}/contacts`, kind: 'write', method: 'POST', path: '/contacts',
      params: { contact: { in: 'body', required: true, type: written } },
      anyOf: [['contact.organisation_name'], ['contact.first_name', 'contact.last_name']], result: { contact } },
    // Changes the contact fields sent; the others keep their values.
    'contacts.update': { docs: `${ref}/contacts`, kind: 'write', method: 'PUT', path: '/contacts/{id}',
      params: { ...id, contact: { in: 'body', required: true, type: written, description: 'Only the fields to update.' } } },
    'invoices.list': { docs: `${ref}/invoices`, path: '/invoices', paging: 'link', records: 'invoices',
      params: { view: { in: 'query', type: 'string', description: 'all (the default), draft, open, overdue, paid and others.' },
        contact: { in: 'query', type: 'string', description: 'A contact\'s url: its invoices only.' }, ...updatedSince, ...perPage },
      result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices`, path: '/invoices/{id}', params: id, result: { invoice } },
    // Creates a draft invoice, its automatic emails off: the call sends and charges nothing.
    'invoices.create': { docs: `${ref}/invoices`, kind: 'write', method: 'POST', path: '/invoices',
      params: { invoice: { in: 'body', required: true,
        type: { contact: 'string', dated_on: 'string', payment_terms_in_days: 'integer', 'reference?': 'string', 'due_on?': 'string',
          'currency?': 'string', 'comments?': 'string', 'po_reference?': 'string',
          send_new_invoice_emails: false, send_reminder_emails: false, send_thank_you_emails: false,
          'invoice_items?': [{ description: 'string', 'item_type?': 'string', 'quantity?': 'string', 'price?': 'string',
            'sales_tax_rate?': 'string' }] },
        description: 'contact is a contact\'s url; dated_on is YYYY-MM-DD; an item\'s price is required unless its item_type is time based.' } },
      result: { invoice } },
    'categories.list': { docs: `${ref}/categories`, path: '/categories',
      params: { sub_accounts: { in: 'query', type: 'boolean', description: 'true lists sub accounts in place of their top accounts.' } },
      result: { 'admin_expenses_categories?': [category], 'cost_of_sales_categories?': [category],
        'income_categories?': [category], 'general_categories?': [category] } },
    'bills.list': { docs: `${ref}/bills`, path: '/bills', paging: 'link', records: 'bills',
      params: { view: { in: 'query', type: 'string', description: 'all (the default), open, overdue, paid and others.' },
        contact: { in: 'query', type: 'string', description: 'A contact\'s url: its bills only.' },
        from_date: { in: 'query', type: 'string' }, to_date: { in: 'query', type: 'string' }, ...updatedSince, ...perPage },
      result: { bills: [bill] } },
    'bills.get': { docs: `${ref}/bills`, path: '/bills/{id}', params: id, result: { bill } },
    'priceListItems.list': { docs: `${ref}/price_list_items`, path: '/price_list_items', paging: 'link', records: 'price_list_items',
      params: { sort: { in: 'query', type: 'string', description: 'created_at (the default), code or updated_at; a leading - descends.' },
        ...perPage },
      result: { price_list_items: [{ url: 'string', 'code?': 'string', 'description?': 'string', 'item_type?': 'string',
        'price?': 'string', 'quantity?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] } },
  },
});
