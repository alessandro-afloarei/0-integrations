import { defineProvider } from '../catalogue.js';

/** TaxJar, US sales tax (a paid subscription): the merchant's API token as Bearer, pinned to API version 2022-01-24;
 * `/v2/categories` checks it: https://developers.taxjar.com/integrations/authentication/. A 429 is retried once.
 * Lists answer ids. Its order and refund writes feed sales tax filings, and its calculations are billed per call:
 * none is declared. https://developers.taxjar.com/api/reference/ */
const ref = 'https://developers.taxjar.com/api/reference/';
/** Live, and the sandbox (Professional plans and higher, its own token): the reference's Introduction. */
const hosts = ['api.taxjar.com', 'api.sandbox.taxjar.com'] as const;
const customer = { customer_id: 'string', 'exemption_type?': 'string', 'name?': 'string', 'country?': 'string', 'state?': 'string',
  'zip?': 'string', 'city?': 'string', 'street?': 'string' } as const;
const transaction = { transaction_id: 'string', 'transaction_date?': 'string', 'provider?': 'string', 'exemption_type?': 'string',
  'to_country?': 'string', 'to_state?': 'string', 'amount?': 'unknown', 'sales_tax?': 'unknown' } as const;
const dates = { transaction_date: { in: 'query', type: 'string', description: 'Only those recorded on this date (or use the range).' },
  from_transaction_date: { in: 'query', type: 'string' }, to_transaction_date: { in: 'query', type: 'string' },
  provider: { in: 'query', type: 'string', description: 'Where they were recorded; api by default.' } } as const;
const transactionId = { transaction_id: { in: 'path', type: 'string', required: true },
  provider: { in: 'query', type: 'string', description: 'Where it was recorded; api by default.' } } as const;

export const taxjar = defineProvider({
  id: 'taxjar', name: 'TaxJar', docs: 'https://developers.taxjar.com/integrations/authentication/',
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.taxjar.com',
    help: 'Live, or the sandbox for testing with a sandbox API token.' },
  { name: 'apiToken', title: 'API token', secret: true,
    help: 'From TaxJar under Account, API Access; the API needs a TaxJar account with a paid subscription.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v2', host: hosts, headers: { 'x-api-version': '2022-01-24' }, retry: {} },
  identify: { request: { path: '/categories' } },
  operations: {
    'customers.list': { docs: `${ref}#get-list-customers`, path: '/customers', result: { customers: ['string'] } },
    'customers.get': { docs: `${ref}#get-show-a-customer`, path: '/customers/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: { customer } },
    // Records a customer and its tax exemption: TaxJar then treats this customer's transactions by it. It moves no
    // money and sends nothing.
    'customers.create': { docs: `${ref}#post-create-a-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { customer_id: { in: 'body', type: 'string', required: true },
        exemption_type: { in: 'body', type: 'string', required: true, enum: ['wholesale', 'government', 'other', 'non_exempt'] },
        name: { in: 'body', type: 'string', required: true },
        exempt_regions: { in: 'body', type: [{ country: 'string', state: 'string' }],
          description: 'Where the customer is exempt: two-letter ISO country and state codes.' },
        country: { in: 'body', type: 'string' }, state: { in: 'body', type: 'string' }, zip: { in: 'body', type: 'string' },
        city: { in: 'body', type: 'string' }, street: { in: 'body', type: 'string' } },
      result: { customer } },
    'orders.list': { docs: `${ref}#get-list-order-transactions`, path: '/transactions/orders', params: dates,
      result: { orders: ['string'] } },
    'orders.get': { docs: `${ref}#get-show-an-order-transaction`, path: '/transactions/orders/{transaction_id}', notFound: 'null',
      params: transactionId, result: { order: transaction } },
    'refunds.list': { docs: `${ref}#get-list-refund-transactions`, path: '/transactions/refunds', params: dates,
      result: { refunds: ['string'] } },
    'refunds.get': { docs: `${ref}#get-show-a-refund-transaction`, path: '/transactions/refunds/{transaction_id}', notFound: 'null',
      params: transactionId, result: { refund: transaction } },
    'taxCategories.list': { docs: `${ref}#get-list-tax-categories`, path: '/categories',
      result: { categories: [{ product_tax_code: 'string', 'name?': 'string', 'description?': 'string' }] } },
  },
});
