import { defineProvider } from '../catalogue.js';

/** Anrok, sales tax and VAT: an API key as Bearer; every request is a POST with a JSON body, the reads too (`{}` where
 * none is named), and a 429 waits
 * its `Retry-After` (https://apidocs.anrok.com/openapi.yaml). No endpoint names the seller, so sign-in only checks the
 * key on the customers list. Its transaction writes feed tax filings and are not declared; nothing here moves money or
 * sends anything. A sandbox is another seller account with its own keys: https://apidocs.anrok.com/tutorials */
const ref = 'https://apidocs.anrok.com/#tag';
const customer = { id: 'string', 'name?': 'string', 'emailAddress?': 'string' } as const;
const product = { name: 'string', 'externalId?': 'string', 'productType?': 'string', 'description?': 'string',
  'taxCategoryId?': { 'type?': 'string', 'id?': 'string' }, 'taxCategoryName?': 'string', 'createdTime?': 'string' } as const;
const transaction = { id: 'string', 'type?': 'string', 'anrokCreatedTime?': 'string', 'anrokModifiedTime?': 'string',
  'sourceBillingSystem?': 'unknown', 'body?': 'unknown' } as const;

export const anrok = defineProvider({
  id: 'anrok', name: 'Anrok', docs: 'https://apidocs.anrok.com/',
  categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key from your seller account\'s API keys page in Anrok ({sellerId}/{apiKeyId}/secret.{secret}).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.anrok.com', headers: { 'content-type': 'application/json' }, retry: {} },
  errors: { detail: 'type' },
  identify: { request: { method: 'POST', path: '/v1/seller/customers/list', json: true } },
  paging: { cursor: { kind: 'cursor', next: 'nextCursor', more: 'hasMore', send: { body: 'cursor' } } },
  operations: {
    'customers.list': { docs: `${ref}/Customers/operation/customersList`, method: 'POST', kind: 'read', path: '/v1/seller/customers/list',
      paging: 'cursor', records: 'customers', params: { limit: { in: 'body', type: 'integer', description: '25 by default, 100 at most.' } },
      result: { customers: [customer] } },
    'customers.get': { docs: `${ref}/Customers/operation/customersGet`, method: 'POST', kind: 'read', path: '/v1/seller/customers/id:{customerId}/get', json: true,
      params: { customerId: { in: 'path', type: 'string', required: true } }, result: customer },
    // Records a customer by your own id (the one your billing system sends on transactions); it moves no money and
    // sends nothing.
    'customers.create': { docs: `${ref}/Customers/operation/customersCreate`, method: 'POST', path: '/v1/seller/customers/create', kind: 'write',
      params: { id: { in: 'body', type: 'string', required: true }, name: { in: 'body', type: 'string', required: true },
        emailAddress: { in: 'body', type: 'string' } },
      result: customer },
    // A premium feature, which Anrok enables on request (hello@anrok.com).
    'transactions.list': { docs: `${ref}/Transactions/operation/transactionsList`, method: 'POST', kind: 'read', path: '/v1/seller/transactions/list',
      paging: 'cursor', records: 'transactions',
      params: { filter: { in: 'body', type: 'unknown',
        description: '{ type: "lastModifiedAfter", value: <ISO 8601 UTC> } or { type: "filingInfo", value: <the filing> }.' },
      limit: { in: 'body', type: 'integer', description: '10 by default, 20 at most.' } },
      result: { transactions: [transaction] } },
    'transactions.get': { docs: `${ref}/Transactions/operation/transactionsGet`, method: 'POST', kind: 'read',
      path: '/v1/seller/transactions/id:{transactionId}/get', json: true,
      params: { transactionId: { in: 'path', type: 'string', required: true } }, result: transaction },
    'products.list': { docs: `${ref}/Products/operation/productsList`, method: 'POST', kind: 'read', path: '/v1/seller/products/list', paging: 'cursor',
      records: 'products', params: { limit: { in: 'body', type: 'integer' },
        includeDefaultProducts: { in: 'body', type: 'boolean', description: 'Also the default products of your integrations.' } },
      result: { products: [product] } },
    'productTaxCategories.list': { docs: `${ref}/Products/operation/productTaxCategoriesList`, method: 'POST', kind: 'read', path: '/v1/seller/productTaxCategories/list', json: true,
      result: { productTaxCategories: [{ id: { type: 'string', id: 'string' }, name: 'string' }] } },
  },
});
