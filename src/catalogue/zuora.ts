import { bodyReq, bodyStr, defineProvider } from '../catalogue-helpers.js';
const hosts = ['rest.zuora.com', 'rest.na.zuora.com', 'rest.eu.zuora.com', 'rest.ap.zuora.com', 'rest.test.zuora.com', 'rest.sandbox.na.zuora.com', 'rest.apisandbox.zuora.com', 'rest.test.eu.zuora.com', 'rest.sandbox.eu.zuora.com', 'rest.test.ap.zuora.com'] as const;
const account = { id: 'string', 'accountNumber?': 'string', 'name?': 'string', 'status?': 'string', 'currency?': 'string', 'balance?': 'number', 'createdDate?': 'string', 'updatedDate?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'status?': 'string', 'accountId?': 'string', 'amount?': 'number', 'balance?': 'number', 'currency?': 'string', 'invoiceDate?': 'string' } as const;
const payment = { id: 'string', 'paymentNumber?': 'string', 'status?': 'string', 'accountId?': 'string', 'amount?': 'number', 'currency?': 'string', 'effectiveDate?': 'string', 'createdDate?': 'string' } as const;
const subscription = { id: 'string', 'name?': 'string', 'status?': 'string', 'accountId?': 'string', 'termType?': 'string', 'termEndDate?': 'string', 'currency?': 'string', 'createdDate?': 'string' } as const;
const product = { id: 'string', 'name?': 'string', 'description?': 'string', 'effectiveStartDate?': 'string', 'effectiveEndDate?': 'string', 'createdDate?': 'string', 'updatedDate?': 'string' } as const;
const contact = { 'address1?': 'string', 'address2?': 'string', 'city?': 'string', 'state?': 'string', 'zipCode?': 'string', 'country?': 'string', 'workPhone?': 'string', 'mobilePhone?': 'string' } as const;
const listed = { params: { pageSize: { in: 'query', type: 'integer', description: '1 to 99; 10 by default.' }, 'filter[]': { in: 'query', type: 'string', description: 'One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN.' } },
  since: { param: 'filter[]', value: 'updateddate.GE:{since}' } } as const;
const key = { key: { in: 'path', type: 'string', required: true, description: 'The object\'s ID or number.' } } as const;
const ref = 'https://developer.zuora.com/v1-api-reference/api';
// A POST or PATCH takes one, for 24 hours, and a PUT does not: https://developer.zuora.com/docs/guides/idempotent-requests, read 2026-12-31.
const once = { name: 'idempotency-key', max: 254 } as const;
export const zuora = defineProvider({
  id: 'zuora', name: 'Zuora', docs: `${ref}/oauth/createtoken`, categories: ['finance'],
  fields: [{ name: 'restHost', title: 'REST host', choices: hosts, help: 'Your tenant\'s REST host, from the table of REST endpoints (rest.zuora.com is US production, Cloud 2). The wrong one refuses the client.' }, { name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true, help: 'An OAuth client your Zuora administrator creates for a user under Settings, Administration, Manage Users. It acts with that user\'s permissions: creating a standalone invoice needs Modify Invoice and Create Standalone Invoice.' }],
  auth: [{ kind: 'token', request: { url: 'https://{restHost}/oauth/token', body: { client_id: '{clientId}', client_secret: '{clientSecret}', grant_type: 'client_credentials' } } }],
  http: { baseUrl: 'https://{restHost}', host: hosts, headers: { 'zuora-version': '2025-08-12' }, retry: { wait: { header: 'ratelimit-reset', unit: 's' } } },
  errors: { failed: { path: 'success', equals: false }, detail: 'reasons.0.code' },
  identify: { request: { path: '/object-query/accounts', query: { pageSize: '1' } } },
  paging: { cursor: { kind: 'cursor', next: 'nextPage', send: { query: 'cursor' } } },
  operations: {
    'accounts.list': { docs: `${ref}/object-queries/queryaccounts`, path: '/object-query/accounts', paging: 'cursor', records: 'data', ...listed, result: { data: [account] } },
    'accounts.get': { docs: `${ref}/object-queries/queryaccountbykey`, path: '/object-query/accounts/{key}', params: key, result: account },
    'accounts.create': { docs: `${ref}/accounts/post_account`, method: 'POST', path: '/v1/accounts', kind: 'write', once, params: { name: bodyReq, currency: bodyReq, billToContact: { in: 'body', required: true, type: { firstName: 'string', lastName: 'string', 'workEmail?': 'string', 'personalEmail?': 'string', ...contact } }, autoPay: { in: 'body', type: false, required: true, description: 'Fixed: future payments are not billed automatically when due.' }, billCycleDay: { in: 'body', type: 'integer', required: true, description: 'The day bill runs invoice the account: 1 to 31 (31 the month\'s end), or 0 to set it automatically.' }, accountNumber: { in: 'body', type: 'string', description: 'Zuora makes one when left out.' } }, result: { 'success?': 'boolean', 'accountId?': 'string', 'accountNumber?': 'string' } },
    'accounts.update': { docs: `${ref}/accounts/put_account`, method: 'PUT', path: '/v1/accounts/{account_key}', kind: 'write', params: { account_key: { in: 'path', type: 'string', required: true, description: 'The account number or ID.' }, name: bodyStr, billToContact: { in: 'body', type: { 'firstName?': 'string', 'lastName?': 'string', ...contact } } }, result: { 'success?': 'boolean' } },
    'invoices.list': { docs: `${ref}/object-queries/queryinvoices`, path: '/object-query/invoices', paging: 'cursor', records: 'data', ...listed, result: { data: [invoice] } },
    'invoices.get': { docs: `${ref}/object-queries/queryinvoicebykey`, path: '/object-query/invoices/{key}', params: key, result: invoice },
    'invoices.create': { docs: `${ref}/invoices/post_standaloneinvoice`, method: 'POST', path: '/v1/invoices', kind: 'write', anyOf: [['accountId'], ['accountNumber']], once, params: { accountId: bodyStr, accountNumber: bodyStr, invoiceDate: { in: 'body', type: 'string', required: true, description: 'yyyy-mm-dd, not in a closed accounting period.' }, status: { in: 'body', type: 'Draft', required: true }, dueDate: { in: 'body', type: 'string', description: 'yyyy-mm-dd.' }, invoiceItems: { in: 'body', type: [{ amount: 'number', serviceStartDate: 'string', 'chargeName?': 'string', 'productRatePlanChargeId?': 'string', 'description?': 'string', 'quantity?': 'number', 'unitPrice?': 'number' }], description: 'At most 1,000; chargeName is needed on an item without productRatePlanChargeId.' } }, result: invoice },
    'payments.list': { docs: `${ref}/object-queries/querypayments`, path: '/object-query/payments', paging: 'cursor', records: 'data', ...listed, result: { data: [payment] } },
    'payments.get': { docs: `${ref}/object-queries/querypaymentbykey`, path: '/object-query/payments/{key}', params: key, result: payment },
    'subscriptions.list': { docs: `${ref}/object-queries/querysubscriptions`, path: '/object-query/subscriptions', paging: 'cursor', records: 'data', ...listed, result: { data: [subscription] } },
    'subscriptions.get': { docs: `${ref}/object-queries/querysubscriptionbykey`, path: '/object-query/subscriptions/{key}', params: key, result: subscription },
    'products.list': { docs: `${ref}/object-queries/queryproducts`, path: '/object-query/products', paging: 'cursor', records: 'data', ...listed, result: { data: [product] } },
  },
});
