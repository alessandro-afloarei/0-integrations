import { defineProvider } from '../catalogue.js';

/** Pennylane, Company API v2: OAuth 2 for an integration partner's app (the provider issues the client after its
 * partner review: the Partnerships team validates the app), or a company API token for your own company (Essential plan
 * or higher). 25 requests every 5 seconds per token, a 429 with `retry-after` in seconds:
 * https://pennylane.readme.io/docs/rate-limiting-1 */
const address = { address: 'string', postal_code: 'string', city: 'string', country_alpha2: 'string' } as const;
const customer = { id: 'integer', name: 'string', 'customer_type?': 'string', 'emails?': ['string'], 'phone?': 'string',
  'billing_address?': { 'address?': 'string', 'postal_code?': 'string', 'city?': 'string', 'country_alpha2?': 'string' },
  created_at: 'string', updated_at: 'string' } as const;
const invoice = { id: 'integer', invoice_number: 'string', currency: 'string', amount: 'string', status: 'string',
  draft: 'boolean', 'date?': 'string', 'customer?': { 'id?': 'integer' } } as const;
const bill = { id: 'integer', invoice_number: 'string', currency: 'string', amount: 'string', 'date?': 'string',
  'deadline?': 'string', 'payment_status?': 'string', 'supplier?': { 'id?': 'integer' } } as const;
const account = { id: 'integer', number: 'string', label: 'string', 'type?': 'string', 'enabled?': 'boolean',
  'vat_rate?': 'string', 'country_alpha2?': 'string' } as const;
const product = { id: 'integer', label: 'string', 'description?': 'string', 'price_before_tax?': 'string', 'price?': 'string',
  'vat_rate?': 'string', 'unit?': 'string', 'currency?': 'string' } as const;
// Contact and address fields only: no IBAN, payment conditions or ledger account.
const contact = { emails: { in: 'body', type: ['string'] }, phone: { in: 'body', type: 'string' },
  recipient: { in: 'body', type: 'string', description: 'The name of the person to whom the invoice is addressed.' },
  delivery_address: { in: 'body', type: address }, reference: { in: 'body', type: 'string' }, notes: { in: 'body', type: 'string' },
  vat_number: { in: 'body', type: 'string', description: 'A company customer only.' },
  reg_no: { in: 'body', type: 'string', description: 'A company customer only.' } } as const;
const names = { name: { in: 'body', type: 'string', description: 'Required for a company customer; a company customer only.' },
  first_name: { in: 'body', type: 'string', description: 'Required for an individual customer; an individual only.' },
  last_name: { in: 'body', type: 'string', description: 'Required for an individual customer; an individual only.' } } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Records per page, 20 by default.' } } as const;
const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const ref = 'https://pennylane.readme.io/reference';

export const pennylane = defineProvider({
  id: 'pennylane', name: 'Pennylane', docs: 'https://pennylane.readme.io/docs/oauth-20-walkthrough',
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.pennylane.com/oauth/authorize', tokenUrl: 'https://app.pennylane.com/oauth/token',
    authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'apiToken', title: 'Company API token', secret: true,
    help: 'For your own company: a Company API token from Settings, Connectivity, Developers (Essential plan or higher), with read and write permissions. An integration partner\'s app connects with OAuth 2, as Pennylane asks.' }] }],
  // A company token is bound to the company the person picks; a firm's token, which names a company on each call, is
  // not this entry's (identify then finds no company).
  scopes: { default: ['customers:all', 'customer_invoices:all', 'supplier_invoices:readonly', 'ledger_accounts:readonly',
    'products:readonly'] },
  revoke: { url: 'https://app.pennylane.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://app.pennylane.com/api/external/v2', minIntervalMs: 200, retry: {} },
  identify: { request: { path: '/me' }, id: 'company.id', name: 'company.name' },
  errors: { detail: 'error' },
  // `t=<seconds>,v1=<hex>`, an HMAC-SHA256 of `<t>.<raw body>` keyed with the subscription's secret, with a 5-minute
  // replay window; `id` is the delivery's, to dedupe on: https://pennylane.readme.io/docs/authorization
  webhook: { kind: 'hmac', header: 'x-pennylane-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}',
    deliveryId: { body: ['id'] } },
  // https://pennylane.readme.io/docs/using-cursor-based-pagination
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', more: 'has_more', send: { query: 'cursor' } } },
  operations: {
    'customers.list': { docs: `${ref}/getcustomers`, path: '/customers', paging: 'cursor', records: 'items', params: limit,
      result: { items: [customer] } },
    'customers.get': { docs: `${ref}/getcustomer`, path: '/customers/{id}', notFound: 'null', params: id, result: customer },
    // Adds a customer to the company's records; it sends nothing.
    'customers.create': { docs: `${ref}/postcustomer`, method: 'POST', path: '/customers', kind: 'write',
      params: { customer_type: { in: 'body', type: 'string', required: true, enum: ['company', 'individual'] }, ...names,
        billing_address: { in: 'body', type: address, required: true }, ...contact },
      result: customer },
    // Changes only the fields sent; it sends nothing and never changes the customer's type.
    'customers.update': { docs: `${ref}/putcustomer`, method: 'PUT', path: '/customers/{id}', kind: 'write',
      params: { ...id, ...names, billing_address: { in: 'body', type: address }, ...contact }, result: customer },
    'invoices.list': { docs: `${ref}/getcustomerinvoices`, path: '/customer_invoices', paging: 'cursor', records: 'items',
      params: limit, result: { items: [invoice] } },
    'invoices.get': { docs: `${ref}/getcustomerinvoice`, path: '/customer_invoices/{id}', notFound: 'null', params: id,
      result: invoice },
    // Creates a draft invoice and sends and charges nothing: `draft` is fixed to `true` (not finalized). Its scope also
    // lets a token finalize and send invoices: those endpoints say "This endpoint requires the following scope:
    // `customer_invoices:all`". The entry declares neither.
    'invoices.create': { docs: `${ref}/postcustomerinvoices`, method: 'POST', path: '/customer_invoices', kind: 'write',
      params: { draft: { in: 'body', type: true, required: true },
        customer_id: { in: 'body', type: 'integer', required: true },
        date: { in: 'body', type: 'string', required: true, description: 'Invoice date (ISO 8601).' },
        deadline: { in: 'body', type: 'string', required: true, description: 'Invoice payment deadline (ISO 8601).' },
        invoice_lines: { in: 'body', required: true, description: 'Each line takes product_id, or label, raw_currency_unit_price, unit and vat_rate.',
          type: [{ quantity: 'number', 'product_id?': 'integer', 'label?': 'string', 'raw_currency_unit_price?': 'string',
            'unit?': 'string', 'vat_rate?': 'string', 'description?': 'string' }] },
        currency: { in: 'body', type: 'string' }, pdf_invoice_subject: { in: 'body', type: 'string', description: 'Invoice title.' },
        label: { in: 'body', type: 'string' } },
      result: invoice },
    'accounts.list': { docs: `${ref}/getledgeraccounts`, path: '/ledger_accounts', paging: 'cursor', records: 'items',
      params: limit, result: { items: [account] } },
    'bills.list': { docs: `${ref}/getsupplierinvoices`, path: '/supplier_invoices', paging: 'cursor', records: 'items',
      params: limit, result: { items: [bill] } },
    'bills.get': { docs: `${ref}/getsupplierinvoice`, path: '/supplier_invoices/{id}', notFound: 'null', params: id, result: bill },
    'items.list': { docs: `${ref}/getproducts`, path: '/products', paging: 'cursor', records: 'items', params: limit,
      result: { items: [product] } },
  },
});
