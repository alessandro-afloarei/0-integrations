import { defineProvider, pathStr, queryStr } from '../catalogue-helpers.js';
const hosts = ['api-m.paypal.com', 'api-m.sandbox.paypal.com'] as const;
const money = { 'currency_code?': 'string', 'value?': 'string' } as const;
const invoice = { id: 'string', 'status?': 'string', 'detail?': { 'invoice_number?': 'string', 'invoice_date?': 'string', 'currency_code?': 'string', 'reference?': 'string' }, 'amount?': money, 'due_amount?': money } as const;
const subscription = { id: 'string', 'status?': 'string', 'plan_id?': 'string', 'start_time?': 'string', 'quantity?': 'string', 'create_time?': 'string', 'update_time?': 'string' } as const;
const product = { id: 'string', 'name?': 'string', 'description?': 'string', 'create_time?': 'string' } as const;
const transaction = { transaction_info: { transaction_id: 'string', 'transaction_event_code?': 'string', 'transaction_initiation_date?': 'string', 'transaction_amount?': money, 'transaction_status?': 'string', 'invoice_id?': 'string' } } as const;
const page = { in: 'query', type: 'integer', description: 'The page number, from 1.' } as const;
const ref = 'https://developer.paypal.com/api';
// Named for this call at https://developer.paypal.com/invoicing/troubleshooting, and its length at https://developer.paypal.com/reference/guidelines/idempotency, read 2026-12-31.
const once = { name: 'paypal-request-id', max: 38 } as const;
export const paypal = defineProvider({
  id: 'paypal', name: 'PayPal', docs: 'https://developer.paypal.com/api/rest/authentication/', categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api-m.paypal.com', help: 'Live, or the sandbox for testing.' }, { name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Secret', secret: true, help: 'Your own app\'s secret, for your own PayPal account: to use the API on behalf of other merchants, PayPal asks you to be part of its partner network.' }],
  auth: [{ kind: 'token', request: { url: 'https://{apiHost}/v1/oauth2/token', body: { grant_type: 'client_credentials' }, basic: ['{clientId}', '{clientSecret}'] } }],
  http: { baseUrl: 'https://{apiHost}', host: hosts, headers: { accept: 'application/json' }, retry: { onlyStated: true } },
  errors: { detail: 'name' },
  identify: { id: 'tokenAnswer.app_id' },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items' }, subscriptions: { kind: 'page', send: { query: 'page' }, list: 'subscriptions' } },
  operations: {
    'invoices.list': { docs: `${ref}/invoicing/v2/invoices-list`, path: '/v2/invoicing/invoices', paging: 'page', records: 'items', params: { page_size: { in: 'query', type: 'integer', description: '1 to 100, 20 by default.' } }, result: { items: [invoice] } },
    'invoices.get': { docs: `${ref}/invoicing/v2/invoices-get`, path: '/v2/invoicing/invoices/{invoice_id}', params: { invoice_id: pathStr }, result: invoice },
    'invoices.create': { docs: `${ref}/invoicing/v2/invoices-create`, method: 'POST', path: '/v2/invoicing/invoices', kind: 'write', once, params: { detail: { in: 'body', type: { currency_code: 'string', 'invoice_number?': 'string', 'invoice_date?': 'string', 'reference?': 'string', 'note?': 'string', 'memo?': 'string' }, required: true, description: 'currency_code is a three-letter ISO 4217 code; invoice_date is a date (YYYY-MM-DD); note is shown to the recipient, memo is private.' }, items: { in: 'body', type: [{ name: 'string', quantity: 'string', unit_amount: { currency_code: 'string', value: 'string' }, 'description?': 'string' }], required: true, description: 'The line items; quantity and value are decimal strings.' }, primary_recipients: { in: 'body', type: [{ 'billing_info?': { 'email_address?': 'string', 'name?': { 'given_name?': 'string', 'surname?': 'string' } } }] } } },
    'transactions.list': { docs: `${ref}/transaction-search/v1/search-get`, path: '/v1/reporting/transactions', params: { start_date: { in: 'query', type: 'string', required: true, description: 'An RFC 3339 date and time, seconds included.' }, end_date: { in: 'query', type: 'string', required: true, description: 'An RFC 3339 date and time, at most 31 days after start_date.' }, transaction_id: queryStr, page, page_size: { in: 'query', type: 'integer', description: '1 to 500, 100 by default.' } }, result: { 'transaction_details?': [transaction], 'page?': 'integer', 'total_pages?': 'integer' } },
    'subscriptions.list': { docs: `${ref}/subscriptions/v1/subscriptions-list`, path: '/v1/billing/subscriptions', paging: 'subscriptions', records: 'subscriptions', params: { statuses: { in: 'query', type: 'string', description: 'A comma-separated list of ACTIVE, SUSPENDED, CANCELLED and EXPIRED.' }, plan_ids: { in: 'query', type: 'string', description: 'A comma-separated list of up to 70 plan IDs.' }, page_size: { in: 'query', type: 'integer', description: '1 to 20, 10 by default.' } }, result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/v1/subscriptions-get`, path: '/v1/billing/subscriptions/{id}', params: { id: pathStr }, result: subscription },
    'products.list': { docs: `${ref}/catalog-products/v1/products-list`, path: '/v1/catalogs/products', params: { page, page_size: { in: 'query', type: 'integer', description: '1 to 20, 10 by default.' } }, result: { 'products?': [product] } },
  },
});
