import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developers.taxjar.com/api/reference/';
const hosts = ['api.taxjar.com', 'api.sandbox.taxjar.com'] as const;
const customer = { customer_id: 'string', 'exemption_type?': 'string', 'name?': 'string', 'country?': 'string', 'state?': 'string', 'zip?': 'string', 'city?': 'string', 'street?': 'string' } as const;
const transaction = { transaction_id: 'string', 'transaction_date?': 'string', 'provider?': 'string', 'exemption_type?': 'string', 'to_country?': 'string', 'to_state?': 'string', 'amount?': 'unknown', 'sales_tax?': 'unknown' } as const;
const dates = { transaction_date: { in: 'query', type: 'string', description: 'Only those recorded on this date (or use the range).' }, from_transaction_date: queryStr, to_transaction_date: queryStr, provider: { in: 'query', type: 'string', description: 'Where they were recorded; api by default.' } } as const;
const transactionId = { transaction_id: pathStr, provider: { in: 'query', type: 'string', description: 'Where it was recorded; api by default.' } } as const;
export const taxjar = defineProvider({
  id: 'taxjar', name: 'TaxJar', docs: 'https://developers.taxjar.com/integrations/authentication/', categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.taxjar.com', help: 'Live, or the sandbox for testing with a sandbox API token.' }, { name: 'apiToken', title: 'API token', secret: true, help: 'From TaxJar under Account, API Access; the API needs a TaxJar account with a paid subscription.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v2', host: hosts, headers: { 'x-api-version': '2022-01-24' }, retry: {} },
  identify: { request: { path: '/categories' } },
  operations: {
    'customers.list': { docs: `${ref}#get-list-customers`, path: '/customers', result: { customers: ['string'] } },
    'customers.get': { docs: `${ref}#get-show-a-customer`, path: '/customers/{customer_id}', notFound: 'null', params: { customer_id: pathStr }, result: { customer } },
    'customers.create': { docs: `${ref}#post-create-a-customer`, method: 'POST', path: '/customers', kind: 'write', params: { customer_id: bodyReq, exemption_type: { in: 'body', type: 'string', required: true, enum: ['wholesale', 'government', 'other', 'non_exempt'] }, name: bodyReq, exempt_regions: { in: 'body', type: [{ country: 'string', state: 'string' }], description: 'Where the customer is exempt: two-letter ISO country and state codes.' }, country: bodyStr, state: bodyStr, zip: bodyStr, city: bodyStr, street: bodyStr }, result: { customer } },
    'orders.list': { docs: `${ref}#get-list-order-transactions`, path: '/transactions/orders', params: dates, result: { orders: ['string'] } },
    'orders.get': { docs: `${ref}#get-show-an-order-transaction`, path: '/transactions/orders/{transaction_id}', notFound: 'null', params: transactionId, result: { order: transaction } },
    'refunds.list': { docs: `${ref}#get-list-refund-transactions`, path: '/transactions/refunds', params: dates, result: { refunds: ['string'] } },
    'refunds.get': { docs: `${ref}#get-show-a-refund-transaction`, path: '/transactions/refunds/{transaction_id}', notFound: 'null', params: transactionId, result: { refund: transaction } },
    'taxCategories.list': { docs: `${ref}#get-list-tax-categories`, path: '/categories', result: { categories: [{ product_tax_code: 'string', 'name?': 'string', 'description?': 'string' }] } },
  },
});
