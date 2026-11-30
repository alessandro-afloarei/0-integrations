import { defineProvider } from '../catalogue.js';

/** Moneybird (API v2) on OAuth 2, a self-serve app, or a personal API token. The account is the first administration
 * the credential reaches: its id is saved and fills the base. A sales invoice create is a draft: the call sends
 * nothing and charges nothing (a separate send turns it open). The API throttles per IP address, and a 429 is retried
 * only after its `Retry-After`: https://developer.moneybird.com/introduction.md */
const ref = 'https://developer.moneybird.com/api';
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const contact = { id: 'string', 'company_name?': 'string', 'firstname?': 'string', 'lastname?': 'string', 'email?': 'string',
  'customer_id?': 'string', 'city?': 'string', 'updated_at?': 'string' } as const;
const salesInvoice = { id: 'string', 'contact_id?': 'string', 'invoice_id?': 'string', 'reference?': 'string', 'state?': 'string',
  'invoice_date?': 'string', 'due_date?': 'string', 'updated_at?': 'string' } as const;
const purchaseInvoice = { id: 'string', 'contact_id?': 'string', 'reference?': 'string', 'state?': 'string', 'date?': 'string',
  'due_date?': 'string', 'total_price_incl_tax?': 'string', 'updated_at?': 'string' } as const;
const contactBody = { contact: { in: 'body', required: true, type: { 'company_name?': 'string', 'firstname?': 'string',
  'lastname?': 'string', 'attention?': 'string', 'address1?': 'string', 'address2?': 'string', 'zipcode?': 'string', 'city?': 'string',
  'country?': 'string', 'phone?': 'string', 'email?': 'string', 'customer_id?': 'string', 'tax_number?': 'string',
  'chamber_of_commerce?': 'string' } } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '1 to 100.' } } as const;
const dated = { filter: { in: 'query', type: 'string',
  description: 'Comma-separated key:value terms, such as state:draft,period:this_year; with no filter, period:this_year applies.' } } as const;

export const moneybird = defineProvider({
  id: 'moneybird', name: 'Moneybird', docs: 'https://developer.moneybird.com/authentication.md',
  categories: ['finance'],
  fields: [{ name: 'apiToken', title: 'Personal API token', secret: true,
    help: 'For your own Moneybird account: an app for other people connects with the OAuth 2 sign-in. Tick the sales invoices, documents and settings scopes.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://moneybird.com/oauth/authorize', tokenUrl: 'https://moneybird.com/oauth/token',
    authorizeParams: { response_type: 'code' },
    help: 'Only an owner of the Moneybird administration can authorize it. Its sales invoice permission also lets it send invoices and reminders to your customers, register and delete payments, change, credit, pause and delete invoices, mark them dubious or uncollectible, and cancel subscriptions; its documents permission lets it create, change and delete purchase invoices and register payments for them.' }, { kind: 'key' }],
  // The entry declares none of what the OAuth 2 help names: https://developer.moneybird.com/api/sales_invoices
  scopes: { default: ['sales_invoices', 'documents', 'settings'] },
  // Revoking either token ends the authorization.
  revoke: { url: 'https://moneybird.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://moneybird.com/api/v2/{administrationId}', bases: { api: 'https://moneybird.com/api/v2' },
    retry: { onlyStated: true } },
  identify: { request: { base: 'api', path: '/administrations.json' }, id: '0.id', name: '0.name' },
  save: { administrationId: '0.id' },
  // `t=` and `v1=` pieces, `{t}.{body}` signed, 5 minutes:
  // https://developer.moneybird.com/webhooks/verifying-signatures.md
  webhook: { kind: 'hmac', header: 'moneybird-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}' },
  // Pages from 1, each answer a list: https://developer.moneybird.com/introduction.md
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts`, path: '/contacts.json', paging: 'page',
      params: { query: { in: 'query', type: 'string', description: 'Free text over names, email, phone, customer id and address.' },
        include_archived: { in: 'query', type: 'boolean' }, ...perPage },
      result: [contact] },
    'contacts.get': { docs: `${ref}/contacts`, path: '/contacts/{id}.json', notFound: 'null', params: id, result: contact },
    // Creates a contact; it reaches no one.
    'contacts.create': { docs: `${ref}/contacts`, kind: 'write', method: 'POST', path: '/contacts.json', params: contactBody,
      anyOf: [['contact.company_name'], ['contact.firstname'], ['contact.lastname']], result: contact },
    // Changes the fields given; the others are not updated.
    'contacts.update': { docs: `${ref}/contacts`, kind: 'write', method: 'PATCH', path: '/contacts/{id}.json',
      params: { ...id, ...contactBody }, result: contact },
    'salesInvoices.list': { docs: `${ref}/sales_invoices`, path: '/sales_invoices.json', paging: 'page',
      params: { ...dated, ...perPage }, result: [salesInvoice] },
    'salesInvoices.get': { docs: `${ref}/sales_invoices`, path: '/sales_invoices/{id}.json', notFound: 'null', params: id,
      result: salesInvoice },
    // Creates a DRAFT sales invoice: it is not sent, and the call charges nothing.
    'salesInvoices.create': { docs: 'https://developer.moneybird.com/integration/creating-sales-invoices.md', kind: 'write',
      method: 'POST', path: '/sales_invoices.json',
      params: { sales_invoice: { in: 'body', required: true, description: 'Prices and amounts as decimal strings ("299.00", "1").',
        type: { contact_id: 'string', 'reference?': 'string', 'invoice_date?': 'string', 'due_date?': 'string', 'currency?': 'string',
          'details_attributes?': [{ 'description?': 'string', 'price?': 'string', 'amount?': 'string', 'tax_rate_id?': 'string',
            'ledger_account_id?': 'string', 'product_id?': 'string' }] } } },
      result: salesInvoice },
    'ledgerAccounts.list': { docs: `${ref}/ledger_accounts`, path: '/ledger_accounts.json',
      result: [{ id: 'string', 'name?': 'string', 'account_type?': 'string', 'account_id?': 'string', 'parent_id?': 'string',
        'active?': 'boolean', 'updated_at?': 'string' }] },
    'purchaseInvoices.list': { docs: `${ref}/documents_purchase_invoices`, path: '/documents/purchase_invoices.json', paging: 'page',
      params: { ...dated, ...perPage }, result: [purchaseInvoice] },
    'purchaseInvoices.get': { docs: `${ref}/documents_purchase_invoices`, path: '/documents/purchase_invoices/{id}.json',
      notFound: 'null', params: id, result: purchaseInvoice },
    'products.list': { docs: `${ref}/products`, path: '/products.json', paging: 'page',
      params: { query: { in: 'query', type: 'string', description: 'Free text over description, title and identifier.' }, ...perPage },
      result: [{ id: 'string', 'title?': 'string', 'description?': 'string', 'identifier?': 'string', 'price?': 'string',
        'currency?': 'string', 'updated_at?': 'string' }] },
    'taxRates.list': { docs: `${ref}/tax_rates`, path: '/tax_rates.json', paging: 'page',
      params: { filter: { in: 'query', type: 'string', description: 'Comma-separated key:value terms, such as tax_rate_type:sales_invoice.' },
        ...perPage },
      result: [{ id: 'string', 'name?': 'string', 'percentage?': 'unknown', 'tax_rate_type?': 'string', 'active?': 'boolean',
        'updated_at?': 'string' }] },
  },
});
