import { defineProvider } from '../catalogue.js';

/** BILL's v3 API on a customer's AP & AR sync token, which cannot pay. The app's developer key is `appKey`, the
 * production key requested by email; BILL approves the app in writing before it reaches customers, and may review it at
 * any time. A session ends after 48 idle hours. 20,000 requests an hour, 3 at once (`BDC_1144`, `BDC_1322`), and 200
 * logins an hour per developer key, shared by all its connections: https://developer.bill.com/docs/api-rate-limits */
const ref = 'https://developer.bill.com/reference';
const max = { max: { in: 'query', type: 'integer', description: 'Results a page: 20 by default, at most 100.' } } as const;
const filterForm = '`{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw.';
/** A later page sets no `filters` or `sort`: its `nextPage` value stands for the search. */
const searched = { ...max, filters: { in: 'query', type: 'string', firstPage: true, description: filterForm },
  sort: { in: 'query', type: 'string', firstPage: true,
    description: '`{field}:{asc|desc}`, several joined by commas, applied in order; ascending by default.' } } as const;
const customer = { id: 'string', name: 'string', email: 'string', 'companyName?': 'string', 'archived?': 'boolean',
  'invoiceCurrency?': 'string', 'createdTime?': 'string', 'updatedTime?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'invoiceDate?': 'string', 'dueDate?': 'string', 'customerId?': 'string',
  'totalAmount?': 'number', 'dueAmount?': 'number', 'status?': 'string' } as const;
const billRecord = { id: 'string', archived: 'boolean', vendorId: 'string', vendorName: 'string', 'amount?': 'number', 'dueAmount?': 'number',
  'dueDate?': 'string', 'paymentStatus?': 'string' } as const;

export const bill = defineProvider({
  id: 'bill', name: 'BILL', docs: 'https://developer.bill.com/docs/token-based-sign-in',
  categories: ['finance'],
  fields: [{ name: 'syncTokenName', title: 'Sync token name', help: 'The name you gave the sync token in BILL, under Settings > Sync & Integrations > Tokens.' },
    { name: 'syncToken', title: 'Sync token', secret: true,
      help: 'The AP & AR sync token from the same page. It creates, changes and archives customers, vendors, invoices, recurring invoices, credit memos, bills, recurring bills, vendor credits and classifications, adds customer contacts (who can then sign in to BILL), gets an invoice\'s payment link for a customer to pay, records payments made outside BILL, reads payments and users, uploads documents, manages webhooks and invites customers and vendors already in the BILL network. It cannot pay a bill, charge a customer, send or mail an invoice, or approve a bill.' },
    { name: 'organizationId', title: 'Organization ID', help: 'Shown at the bottom of Settings > Sync & Integrations > Manage Developer Keys in BILL.' }],
  auth: [{ kind: 'token', send: { header: 'sessionid' }, request: { url: 'https://gateway.prod.bill.com/connect/v3/login', json: true, token: 'sessionId',
    body: { username: '{syncTokenName}', password: '{syncToken}', organizationId: '{organizationId}', devKey: '{appKey}' } } }],
  http: { baseUrl: 'https://gateway.prod.bill.com/connect', headers: { devkey: '{appKey}' } },
  identify: { request: { path: '/v3/login/session' }, id: 'organizationId' },
  errors: { detail: '0.code', rules: [{ when: { detail: 'BDC_1144' }, code: 'rate_limited' }, { when: { detail: 'BDC_1322' }, code: 'rate_limited' }] },
  // A later page sends no filter or sort (`firstPage`): https://developer.bill.com/docs/search-op-with-lists
  paging: { page: { kind: 'cursor', next: 'nextPage', send: { query: 'page' } } },
  operations: {
    'customers.list': { docs: `${ref}/listcustomers`, path: '/v3/customers', paging: 'page', records: 'results',
      params: { ...searched, filters: { ...searched.filters, description: `${filterForm} \`name:fz:<words>\` matches names loosely and does not page.` } },
      result: { results: [customer] } },
    'customers.get': { docs: `${ref}/getcustomer`, path: '/v3/customers/{customerId}',
      params: { customerId: { in: 'path', type: 'string', required: true, description: 'The customer\'s id, beginning with `0cu`.' } }, result: customer },
    'invoices.list': { docs: `${ref}/listinvoices`, path: '/v3/invoices', paging: 'page', records: 'results', params: searched,
      result: { results: [invoice] } },
    'invoices.get': { docs: `${ref}/getinvoice`, path: '/v3/invoices/{invoiceId}',
      params: { invoiceId: { in: 'path', type: 'string', required: true, description: 'The invoice\'s id, beginning with `00e`.' } }, result: invoice },
    'chartOfAccounts.list': { docs: `${ref}/listclassificationchartofaccounts`, path: '/v3/classifications/chart-of-accounts', paging: 'page',
      records: 'results', params: searched,
      result: { results: [{ id: 'string', 'name?': 'string', 'archived?': 'boolean', 'parentId?': 'string', 'updatedTime?': 'string' }] } },
    'bills.list': { docs: `${ref}/listbills`, path: '/v3/bills', paging: 'page', records: 'results', params: searched, result: { results: [billRecord] } },
    'bills.get': { docs: `${ref}/getbill`, path: '/v3/bills/{billId}',
      params: { billId: { in: 'path', type: 'string', required: true, description: 'The bill\'s id, beginning with `00n`.' } }, result: billRecord },
    'items.list': { docs: `${ref}/listclassificationitems`, path: '/v3/classifications/items', paging: 'page', records: 'results', params: searched,
      result: { results: [{ id: 'string', 'name?': 'string', 'type?': 'string', 'price?': 'number', 'archived?': 'boolean', 'updatedTime?': 'string' }] } },
  },
});
