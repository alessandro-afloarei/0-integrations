import { defineProvider } from '../catalogue.js';

/** Holded: a scoped API key as Bearer (https://www.holded.com/en-us/developers/authentication). Every call counts
 * against the monthly quota; past it a yearly plan pays for the extra calls, and a monthly plan moves up a plan (two
 * steps at most), answering 429 if that does not reach Premium: https://www.holded.com/en-us/developers/rate-limiting.
 * Lists page by cursor. No invoice is created (settings may approve it), sent, approved or paid here. */
const ref = 'https://www.holded.com/en-us/developers/api-reference';
const contact = { id: 'string', 'name?': 'string', 'code?': 'string', 'email?': 'string', 'type?': 'string',
  'is_person?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const written = { code: { in: 'body', type: 'string', nullable: true, description: 'The tax identification number (NIF, CIF).' },
  vat_number: { in: 'body', type: 'string', nullable: true }, trade_name: { in: 'body', type: 'string', nullable: true },
  is_person: { in: 'body', type: 'boolean' },
  email: { in: 'body', type: 'string', nullable: true, description: 'Several may be sent, separated by commas or semicolons.' },
  phone: { in: 'body', type: 'string', nullable: true }, mobile: { in: 'body', type: 'string', nullable: true },
  website: { in: 'body', type: 'string', nullable: true },
  type: { in: 'body', type: 'string', nullable: true, enum: ['client', 'debtor', 'supplier', 'creditor', 'lead'] },
  bill_address: { in: 'body', type: { 'address?': 'string', 'city?': 'string', 'postal_code?': 'string', 'province?': 'string',
    'country?': 'string', 'country_code?': 'string', 'info?': 'string' }, nullable: true } } as const;
const document = { id: 'string', 'document_number?': 'string', 'contact_id?': 'string', 'contact_name?': 'string',
  'date?': 'string', 'due_date?': 'string', 'total?': 'string', 'status?': 'string' } as const;
const filters = { contact_id: { in: 'query', type: 'string' },
  status: { in: 'query', type: 'string', enum: ['pending', 'completed', 'partial', 'cancelled', 'failed', 'overdue', 'outstanding'],
    description: 'A payment status.' },
  start_date: { in: 'query', type: 'string', description: 'Issued on or after this date (ISO 8601).' },
  end_date: { in: 'query', type: 'string', description: 'Issued on or before this date (ISO 8601).' },
  approval_status: { in: 'query', type: 'string', enum: ['draft', 'approved'] },
  limit: { in: 'query', type: 'integer', description: '50 by default, at most 200.' } } as const;
const cursor = { kind: 'cursor', next: 'cursor', more: 'has_more', send: { query: 'cursor' } } as const;

export const holded = defineProvider({
  id: 'holded', name: 'Holded', docs: 'https://www.holded.com/en-us/developers/authentication',
  categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'Under Settings, then API. Give it account:info.read, contacts:contacts.read and .write, sales:invoices.read, accounting:chart-of-accounts.read, accounting:purchases.read, accounting:taxes.read and inventory:products.read. Every call counts against the plan\'s monthly quota (500 on Starter): past it, the excess is billed monthly, or a monthly plan moves up a plan automatically (two steps at most).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.holded.com/api/v2', headers: { accept: 'application/json', 'content-type': 'application/json' },
    retry: { onlyStated: true } },
  identify: { request: { path: '/account' } },
  paging: { cursor },
  // https://www.holded.com/en-us/developers/webhooks: a hex HMAC-SHA256 of the raw body, keyed with the webhook secret.
  // Its event id is a header the signature does not cover, so no delivery id is declared.
  webhook: { kind: 'hmac', header: 'x-holded-webhook-signature', prefix: 'sha256=' },
  operations: {
    'contacts.list': { docs: `${ref}/contact/list-contacts`, path: '/contacts', paging: 'cursor', records: 'items',
      params: { email: { in: 'query', type: 'string', description: 'Exact match.' }, phone: { in: 'query', type: 'string' },
        code: { in: 'query', type: 'string', description: 'The tax identification number, exact match.' },
        type: { in: 'query', type: 'string', enum: ['client', 'debtor', 'supplier', 'creditor', 'lead'] },
        limit: { in: 'query', type: 'integer', description: '25 by default, at most 100.' } },
      result: { items: [contact] } },
    'contacts.get': { docs: `${ref}/contact/get-a-contact-by-id`, path: '/contacts/{contactId}',
      params: { contactId: { in: 'path', type: 'string', required: true } }, result: contact },
    // Creates a contact; nothing is sent to it.
    'contacts.create': { docs: `${ref}/contact/create-a-contact`, kind: 'write', method: 'POST', path: '/contacts',
      params: { name: { in: 'body', type: 'string', required: true }, ...written }, result: { id: 'string' } },
    // Changes the fields sent; any field left out keeps its value.
    'contacts.update': { docs: `${ref}/contact/update-some-fields-of-a-contact`, kind: 'write', method: 'PATCH',
      path: '/contacts/{contactId}',
      params: { contactId: { in: 'path', type: 'string', required: true }, name: { in: 'body', type: 'string' }, ...written },
      result: { status: 'integer' } },
    'invoices.list': { docs: `${ref}/invoices/list-invoices`, path: '/invoices', paging: 'cursor', records: 'items', params: filters,
      result: { items: [document] } },
    'invoices.get': { docs: `${ref}/invoices/get-an-invoice`, path: '/invoices/{invoiceId}',
      params: { invoiceId: { in: 'path', type: 'string', required: true } }, result: document },
    'accounts.list': { docs: `${ref}/accounting/list-chart-of-accounts`, path: '/accounting-accounts',
      params: { archived: { in: 'query', type: 'boolean' }, include_empty: { in: 'query', type: 'boolean' },
        text: { in: 'query', type: 'string', description: 'Part of an account\'s name or number.' } },
      result: { items: [{ id: 'string', 'number?': 'integer', 'name?': 'string', 'group?': 'string', 'archived?': 'boolean' }] } },
    'purchases.list': { docs: `${ref}/purchases/list-purchases`, path: '/purchases', paging: 'cursor', records: 'items', params: filters,
      result: { items: [document] } },
    'purchases.get': { docs: `${ref}/purchases/get-a-purchase`, path: '/purchases/{purchaseId}',
      params: { purchaseId: { in: 'path', type: 'string', required: true } }, result: document },
    'products.list': { docs: `${ref}/products/list-all-products`, path: '/products', paging: 'cursor', records: 'items',
      params: { name: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'integer', description: '50 by default, at most 200.' } },
      result: { items: [{ id: 'string', 'name?': 'string', 'sku?': 'string', 'price?': 'string', 'kind?': 'string', 'archived?': 'boolean' }] } },
    'taxes.list': { docs: `${ref}/tax/list-all-taxes`, path: '/taxes',
      result: { items: [{ id: 'string', 'name?': 'string', 'amount?': 'string', 'type?': 'string', 'key?': 'string' }] } },
  },
});
