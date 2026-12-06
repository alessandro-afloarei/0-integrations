import { defineProvider } from '../catalogue.js';
import { bodyStr, pathInt } from '../catalogue-helpers.js';
const address = { address: 'string', postal_code: 'string', city: 'string', country_alpha2: 'string' } as const;
const customer = { id: 'integer', name: 'string', 'customer_type?': 'string', 'emails?': ['string'], 'phone?': 'string', 'billing_address?': { 'address?': 'string', 'postal_code?': 'string', 'city?': 'string', 'country_alpha2?': 'string' }, created_at: 'string', updated_at: 'string' } as const;
const invoice = { id: 'integer', invoice_number: 'string', currency: 'string', amount: 'string', status: 'string', draft: 'boolean', 'date?': 'string', 'customer?': { 'id?': 'integer' } } as const;
const bill = { id: 'integer', invoice_number: 'string', currency: 'string', amount: 'string', 'date?': 'string', 'deadline?': 'string', 'payment_status?': 'string', 'supplier?': { 'id?': 'integer' } } as const;
const account = { id: 'integer', number: 'string', label: 'string', 'type?': 'string', 'enabled?': 'boolean', 'vat_rate?': 'string', 'country_alpha2?': 'string' } as const;
const product = { id: 'integer', label: 'string', 'description?': 'string', 'price_before_tax?': 'string', 'price?': 'string', 'vat_rate?': 'string', 'unit?': 'string', 'currency?': 'string' } as const;
const contact = { emails: { in: 'body', type: ['string'] }, phone: bodyStr, recipient: { in: 'body', type: 'string', description: 'The name of the person to whom the invoice is addressed.' }, delivery_address: { in: 'body', type: address }, reference: bodyStr, notes: bodyStr, vat_number: { in: 'body', type: 'string', description: 'A company customer only.' }, reg_no: { in: 'body', type: 'string', description: 'A company customer only.' } } as const;
const names = { name: { in: 'body', type: 'string', description: 'Required for a company customer; a company customer only.' }, first_name: { in: 'body', type: 'string', description: 'Required for an individual customer; an individual only.' }, last_name: { in: 'body', type: 'string', description: 'Required for an individual customer; an individual only.' } } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Records per page, 20 by default.' } } as const;
const id = { id: pathInt } as const;
const ref = 'https://pennylane.readme.io/reference';
export const pennylane = defineProvider({
  id: 'pennylane', name: 'Pennylane', docs: 'https://pennylane.readme.io/docs/oauth-20-walkthrough', categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.pennylane.com/oauth/authorize', tokenUrl: 'https://app.pennylane.com/oauth/token', authorizeParams: { response_type: 'code' } }, { kind: 'key', fields: [{ name: 'apiToken', title: 'Company API token', secret: true, help: 'For your own company: a Company API token from Settings, Connectivity, Developers (Essential plan or higher), with read and write permissions. An integration partner\'s app connects with OAuth 2, as Pennylane asks.' }] }],
  scopes: { default: ['customers:all', 'customer_invoices:all', 'supplier_invoices:readonly', 'ledger_accounts:readonly', 'products:readonly'] },
  revoke: { url: 'https://app.pennylane.com/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://app.pennylane.com/api/external/v2', minIntervalMs: 200, retry: {} },
  identify: { request: { path: '/me' }, id: 'company.id', name: 'company.name' },
  errors: { detail: 'error' },
  webhook: { kind: 'hmac', header: 'x-pennylane-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}', deliveryId: { body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', more: 'has_more', send: { query: 'cursor' } } },
  operations: {
    'customers.list': { docs: `${ref}/getcustomers`, path: '/customers', paging: 'cursor', records: 'items', params: limit, result: { items: [customer] } },
    'customers.get': { docs: `${ref}/getcustomer`, path: '/customers/{id}', notFound: 'null', params: id, result: customer },
    'customers.create': { docs: `${ref}/postcustomer`, method: 'POST', path: '/customers', kind: 'write', params: { customer_type: { in: 'body', type: 'string', required: true, enum: ['company', 'individual'] }, ...names, billing_address: { in: 'body', type: address, required: true }, ...contact }, result: customer },
    'customers.update': { docs: `${ref}/putcustomer`, method: 'PUT', path: '/customers/{id}', kind: 'write', params: { ...id, ...names, billing_address: { in: 'body', type: address }, ...contact }, result: customer },
    'invoices.list': { docs: `${ref}/getcustomerinvoices`, path: '/customer_invoices', paging: 'cursor', records: 'items', params: limit, result: { items: [invoice] } },
    'invoices.get': { docs: `${ref}/getcustomerinvoice`, path: '/customer_invoices/{id}', notFound: 'null', params: id, result: invoice },
    'invoices.create': { docs: `${ref}/postcustomerinvoices`, method: 'POST', path: '/customer_invoices', kind: 'write', params: { draft: { in: 'body', type: true, required: true }, customer_id: { in: 'body', type: 'integer', required: true }, date: { in: 'body', type: 'string', required: true, description: 'Invoice date (ISO 8601).' }, deadline: { in: 'body', type: 'string', required: true, description: 'Invoice payment deadline (ISO 8601).' }, invoice_lines: { in: 'body', required: true, description: 'Each line takes product_id, or label, raw_currency_unit_price, unit and vat_rate.', type: [{ quantity: 'number', 'product_id?': 'integer', 'label?': 'string', 'raw_currency_unit_price?': 'string', 'unit?': 'string', 'vat_rate?': 'string', 'description?': 'string' }] }, currency: bodyStr, pdf_invoice_subject: { in: 'body', type: 'string', description: 'Invoice title.' }, label: bodyStr }, result: invoice },
    'accounts.list': { docs: `${ref}/getledgeraccounts`, path: '/ledger_accounts', paging: 'cursor', records: 'items', params: limit, result: { items: [account] } },
    'bills.list': { docs: `${ref}/getsupplierinvoices`, path: '/supplier_invoices', paging: 'cursor', records: 'items', params: limit, result: { items: [bill] } },
    'bills.get': { docs: `${ref}/getsupplierinvoice`, path: '/supplier_invoices/{id}', notFound: 'null', params: id, result: bill },
    'items.list': { docs: `${ref}/getproducts`, path: '/products', paging: 'cursor', records: 'items', params: limit, result: { items: [product] } },
  },
});
