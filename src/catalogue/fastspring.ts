import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const account = { id: 'string', 'contact?': { 'first?': 'string', 'last?': 'string', 'email?': 'string', 'company?': 'string', 'phone?': 'string' }, 'country?': 'string', 'language?': 'string', 'url?': 'string' } as const;
const order = { id: 'string', 'reference?': 'string', 'completed?': 'boolean', 'live?': 'boolean', 'account?': 'string', 'currency?': 'string', 'total?': 'number', 'changedInSeconds?': 'integer' } as const;
const subscription = { id: 'string', 'state?': 'string', 'active?': 'boolean', 'account?': 'string', 'product?': 'string', 'currency?': 'string', 'autoRenew?': 'boolean', 'changedInSeconds?': 'integer' } as const;
const invoice = { id: 'string', 'status?': 'string', 'orderReference?': 'string', 'companyName?': 'string', 'currency?': 'string', 'totalOrderValue?': 'number', 'createdOn?': 'string', 'dueDate?': 'string' } as const;
const contact = { 'company?': 'string', 'phone?': 'string' } as const;
const page = { 'page?': 'integer', 'nextPage?': 'integer', 'total?': 'integer' } as const;
const ref = 'https://developer.fastspring.com/reference';
export const fastspring = defineProvider({
  id: 'fastspring', name: 'FastSpring', docs: `${ref}/api-overview`, categories: ['finance'],
  fields: [{ name: 'username', title: 'API username' }, { name: 'password', title: 'API password', secret: true, help: 'From Developer Tools, APIs, API Credentials, where Create generates a username and password; the password is shown once.' }],
  auth: [{ kind: 'key', send: { basic: ['{username}', '{password}'] } }],
  http: { baseUrl: 'https://api.fastspring.com', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)', 'content-type': 'application/json' }, retry: {} },
  errors: { detail: 'code' },
  identify: { request: { path: '/accounts', query: { limit: '1' } } },
  paging: { orders: { kind: 'page', send: { query: 'page' }, list: 'orders' }, subscriptions: { kind: 'page', send: { query: 'page' }, list: 'subscriptions', first: 1, total: { entries: 'total' } } },
  webhook: { kind: 'hmac', header: 'x-fs-signature', encoding: 'base64', deliveryId: { each: 'events', body: ['id'] } },
  operations: {
    'accounts.list': { docs: `${ref}/list-all-accounts`, path: '/accounts', params: { email: { in: 'query', type: 'string', description: 'Only accounts with this email address.' }, limit: { in: 'query', type: 'integer', description: '50 by default.' }, page: { in: 'query', type: 'integer', description: 'Which page of results.' } }, result: { ...page, accounts: ['string'] } },
    'accounts.get': { docs: `${ref}/retrieve-an-account`, path: '/accounts/{account_id}', params: { account_id: pathStr }, result: account },
    'accounts.create': { docs: `${ref}/create-an-account`, method: 'POST', path: '/accounts', kind: 'write', params: { contact: { in: 'body', type: { first: 'string', last: 'string', email: 'string', ...contact } }, country: { in: 'body', type: 'string', description: 'Two letters (ISO 3166-1 alpha-2); FastSpring recommends it.' }, language: { in: 'body', type: 'string', description: 'Two letters (ISO 639).' } }, result: { id: 'string', 'account?': 'string', 'result?': 'string' } },
    'accounts.update': { docs: `${ref}/update-an-account`, method: 'POST', path: '/accounts/{account_id}', kind: 'write', params: { account_id: pathStr, contact: { in: 'body', type: { email: 'string', 'first?': 'string', 'last?': 'string', ...contact }, description: 'Its email is required whenever the contact is sent.' }, address: { in: 'body', type: { 'line1?': 'string', 'line2?': 'string', 'city?': 'string', 'region?': 'string', 'country?': 'string', 'postalCode?': 'string' } }, country: bodyStr, language: bodyStr }, result: { id: 'string', 'account?': 'string', 'result?': 'string' } },
    'orders.list': { docs: `${ref}/list-all-orders`, path: '/orders', paging: 'orders', records: 'orders', params: { scope: { in: 'query', type: 'string', enum: ['all', 'live', 'test'] }, limit: { in: 'query', type: 'integer', description: '50 by default.' } }, result: { orders: ['string'] } },
    'orders.get': { docs: `${ref}/retrieve-an-order`, path: '/orders/{order_id}', params: { order_id: pathStr }, result: order },
    'subscriptions.list': { docs: `${ref}/list-all-subscriptions`, path: '/subscriptions', paging: 'subscriptions', records: 'subscriptions', params: { accountId: queryStr, limit: { in: 'query', type: 'integer', description: '50 by default.' } }, result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/retrieve-a-subscription`, path: '/subscriptions/{subscription_id}', params: { subscription_id: pathStr }, result: subscription },
    'products.list': { docs: `${ref}/list-all-product-paths`, path: '/products', result: { ...page, products: ['string'] } },
    'invoices.get': { docs: `${ref}/getinvoicebyid`, path: '/invoices/{invoiceId}', params: { invoiceId: pathStr }, result: invoice },
  },
});
