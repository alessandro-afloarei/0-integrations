import { defineProvider } from '../catalogue.js';
import { bodyBool, bodyReq, bodyStr, pathStr, queryBool, queryStr } from '../catalogue-helpers.js';
const ref = 'https://www.holded.com/en-us/developers/api-reference';
const contact = { id: 'string', 'name?': 'string', 'code?': 'string', 'email?': 'string', 'type?': 'string', 'is_person?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const written = { code: { in: 'body', type: 'string', nullable: true, description: 'The tax identification number (NIF, CIF).' }, vat_number: { in: 'body', type: 'string', nullable: true }, trade_name: { in: 'body', type: 'string', nullable: true }, is_person: bodyBool, email: { in: 'body', type: 'string', nullable: true, description: 'Several may be sent, separated by commas or semicolons.' }, phone: { in: 'body', type: 'string', nullable: true }, mobile: { in: 'body', type: 'string', nullable: true }, website: { in: 'body', type: 'string', nullable: true }, type: { in: 'body', type: 'string', nullable: true, enum: ['client', 'debtor', 'supplier', 'creditor', 'lead'] }, bill_address: { in: 'body', type: { 'address?': 'string', 'city?': 'string', 'postal_code?': 'string', 'province?': 'string', 'country?': 'string', 'country_code?': 'string', 'info?': 'string' }, nullable: true } } as const;
const document = { id: 'string', 'document_number?': 'string', 'contact_id?': 'string', 'contact_name?': 'string', 'date?': 'string', 'due_date?': 'string', 'total?': 'string', 'status?': 'string' } as const;
const filters = { contact_id: queryStr, status: { in: 'query', type: 'string', enum: ['pending', 'completed', 'partial', 'cancelled', 'failed', 'overdue', 'outstanding'], description: 'A payment status.' }, start_date: { in: 'query', type: 'string', description: 'Issued on or after this date (ISO 8601).' }, end_date: { in: 'query', type: 'string', description: 'Issued on or before this date (ISO 8601).' }, approval_status: { in: 'query', type: 'string', enum: ['draft', 'approved'] }, limit: { in: 'query', type: 'integer', description: '50 by default, at most 200.' } } as const;
const cursor = { kind: 'cursor', next: 'cursor', more: 'has_more', send: { query: 'cursor' } } as const;
export const holded = defineProvider({
  id: 'holded', name: 'Holded', docs: 'https://www.holded.com/en-us/developers/authentication', categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Under Settings, then API. Give it account:info.read, contacts:contacts.read and .write, sales:invoices.read, accounting:chart-of-accounts.read, accounting:purchases.read, accounting:taxes.read and inventory:products.read. Every call counts against the plan\'s monthly quota (500 on Starter): past it, the excess is billed monthly, or a monthly plan moves up a plan automatically (two steps at most).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.holded.com/api/v2', headers: { accept: 'application/json', 'content-type': 'application/json' }, retry: { onlyStated: true } },
  identify: { request: { path: '/account' } },
  paging: { cursor },
  webhook: { kind: 'hmac', header: 'x-holded-webhook-signature', prefix: 'sha256=' },
  operations: {
    'contacts.list': { docs: `${ref}/contact/list-contacts`, path: '/contacts', paging: 'cursor', records: 'items', params: { email: { in: 'query', type: 'string', description: 'Exact match.' }, phone: queryStr, code: { in: 'query', type: 'string', description: 'The tax identification number, exact match.' }, type: { in: 'query', type: 'string', enum: ['client', 'debtor', 'supplier', 'creditor', 'lead'] }, limit: { in: 'query', type: 'integer', description: '25 by default, at most 100.' } }, result: { items: [contact] } },
    'contacts.get': { docs: `${ref}/contact/get-a-contact-by-id`, path: '/contacts/{contactId}', params: { contactId: pathStr }, result: contact },
    'contacts.create': { docs: `${ref}/contact/create-a-contact`, kind: 'write', method: 'POST', path: '/contacts', params: { name: bodyReq, ...written }, result: { id: 'string' } },
    'contacts.update': { docs: `${ref}/contact/update-some-fields-of-a-contact`, kind: 'write', method: 'PATCH', path: '/contacts/{contactId}', params: { contactId: pathStr, name: bodyStr, ...written }, result: { status: 'integer' } },
    'invoices.list': { docs: `${ref}/invoices/list-invoices`, path: '/invoices', paging: 'cursor', records: 'items', params: filters, result: { items: [document] } },
    'invoices.get': { docs: `${ref}/invoices/get-an-invoice`, path: '/invoices/{invoiceId}', params: { invoiceId: pathStr }, result: document },
    'accounts.list': { docs: `${ref}/accounting/list-chart-of-accounts`, path: '/accounting-accounts', params: { archived: queryBool, include_empty: queryBool, text: { in: 'query', type: 'string', description: 'Part of an account\'s name or number.' } }, result: { items: [{ id: 'string', 'number?': 'integer', 'name?': 'string', 'group?': 'string', 'archived?': 'boolean' }] } },
    'purchases.list': { docs: `${ref}/purchases/list-purchases`, path: '/purchases', paging: 'cursor', records: 'items', params: filters, result: { items: [document] } },
    'purchases.get': { docs: `${ref}/purchases/get-a-purchase`, path: '/purchases/{purchaseId}', params: { purchaseId: pathStr }, result: document },
    'products.list': { docs: `${ref}/products/list-all-products`, path: '/products', paging: 'cursor', records: 'items', params: { name: queryStr, limit: { in: 'query', type: 'integer', description: '50 by default, at most 200.' } }, result: { items: [{ id: 'string', 'name?': 'string', 'sku?': 'string', 'price?': 'string', 'kind?': 'string', 'archived?': 'boolean' }] } },
    'taxes.list': { docs: `${ref}/tax/list-all-taxes`, path: '/taxes', result: { items: [{ id: 'string', 'name?': 'string', 'amount?': 'string', 'type?': 'string', 'key?': 'string' }] } },
  },
});
