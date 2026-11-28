import { defineProvider } from '../catalogue.js';

/** FastSpring: API credentials (a generated username and password) as Basic on `api.fastspring.com`, each request
 * naming its integration in `User-Agent` (an app sets its own); a 429 states its wait in `Retry-After`. Account and
 * product lists answer ids, one page. A post may hold several events, signed with the webhook's secret (set one) as
 * base64 HMAC-SHA256 in `X-FS-Signature`: https://developer.fastspring.com/reference/message-security */
const account = { id: 'string', 'contact?': { 'first?': 'string', 'last?': 'string', 'email?': 'string', 'company?': 'string',
  'phone?': 'string' }, 'country?': 'string', 'language?': 'string', 'url?': 'string' } as const;
const order = { id: 'string', 'reference?': 'string', 'completed?': 'boolean', 'live?': 'boolean', 'account?': 'string',
  'currency?': 'string', 'total?': 'number', 'changedInSeconds?': 'integer' } as const;
const subscription = { id: 'string', 'state?': 'string', 'active?': 'boolean', 'account?': 'string', 'product?': 'string',
  'currency?': 'string', 'autoRenew?': 'boolean', 'changedInSeconds?': 'integer' } as const;
const invoice = { id: 'string', 'status?': 'string', 'orderReference?': 'string', 'companyName?': 'string', 'currency?': 'string',
  'totalOrderValue?': 'number', 'createdOn?': 'string', 'dueDate?': 'string' } as const;
const contact = { 'company?': 'string', 'phone?': 'string' } as const;
const page = { 'page?': 'integer', 'nextPage?': 'integer', 'total?': 'integer' } as const;
const ref = 'https://developer.fastspring.com/reference';

export const fastspring = defineProvider({
  id: 'fastspring', name: 'FastSpring', docs: `${ref}/api-overview`,
  categories: ['finance'],
  fields: [{ name: 'username', title: 'API username' },
  { name: 'password', title: 'API password', secret: true,
    help: 'From Developer Tools, APIs, API Credentials, where Create generates a username and password; the password is shown once.' }],
  auth: [{ kind: 'key', send: { basic: ['{username}', '{password}'] } }],
  http: { baseUrl: 'https://api.fastspring.com', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)', 'content-type': 'application/json' },
    retry: {} },
  errors: { detail: 'code' },
  // No endpoint names the store: a page of account ids checks the credentials.
  identify: { request: { path: '/accounts', query: { limit: '1' } } },
  // A subscriptions request with any query parameter answers whole subscriptions (without one, only ids), so the walk
  // sends page 1 first.
  paging: { orders: { kind: 'page', send: { query: 'page' }, list: 'orders' },
    subscriptions: { kind: 'page', send: { query: 'page' }, list: 'subscriptions', first: 1, total: { entries: 'total' } } },
  // Automatic retries carry the same event ID: an app dedupes each event on its `id` (`eventIds`).
  webhook: { kind: 'hmac', header: 'x-fs-signature', encoding: 'base64', deliveryId: { each: 'events', body: ['id'] } },
  operations: {
    'accounts.list': { docs: `${ref}/list-all-accounts`, path: '/accounts',
      params: { email: { in: 'query', type: 'string', description: 'Only accounts with this email address.' },
        limit: { in: 'query', type: 'integer', description: '50 by default.' },
        page: { in: 'query', type: 'integer', description: 'Which page of results.' } },
      result: { ...page, accounts: ['string'] } },
    'accounts.get': { docs: `${ref}/retrieve-an-account`, path: '/accounts/{account_id}',
      params: { account_id: { in: 'path', type: 'string', required: true } }, result: account },
    // Creates an account with contact fields alone: nothing is charged.
    'accounts.create': { docs: `${ref}/create-an-account`, method: 'POST', path: '/accounts', kind: 'write',
      params: { contact: { in: 'body', type: { first: 'string', last: 'string', email: 'string', ...contact } },
        country: { in: 'body', type: 'string', description: 'Two letters (ISO 3166-1 alpha-2); FastSpring recommends it.' },
        language: { in: 'body', type: 'string', description: 'Two letters (ISO 639).' } },
      result: { id: 'string', 'account?': 'string', 'result?': 'string' } },
    // Changes only the fields sent ("Any parameters not provided are left unchanged"): contact and address alone.
    'accounts.update': { docs: `${ref}/update-an-account`, method: 'POST', path: '/accounts/{account_id}', kind: 'write',
      params: { account_id: { in: 'path', type: 'string', required: true },
        contact: { in: 'body', type: { email: 'string', 'first?': 'string', 'last?': 'string', ...contact },
          description: 'Its email is required whenever the contact is sent.' },
        address: { in: 'body', type: { 'line1?': 'string', 'line2?': 'string', 'city?': 'string', 'region?': 'string',
          'country?': 'string', 'postalCode?': 'string' } },
        country: { in: 'body', type: 'string' }, language: { in: 'body', type: 'string' } },
      result: { id: 'string', 'account?': 'string', 'result?': 'string' } },
    'orders.list': { docs: `${ref}/list-all-orders`, path: '/orders', paging: 'orders', records: 'orders',
      params: { scope: { in: 'query', type: 'string', enum: ['all', 'live', 'test'] },
        limit: { in: 'query', type: 'integer', description: '50 by default.' } },
      result: { orders: ['string'] } },
    'orders.get': { docs: `${ref}/retrieve-an-order`, path: '/orders/{order_id}',
      params: { order_id: { in: 'path', type: 'string', required: true } }, result: order },
    'subscriptions.list': { docs: `${ref}/list-all-subscriptions`, path: '/subscriptions', paging: 'subscriptions',
      records: 'subscriptions',
      params: { accountId: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'integer', description: '50 by default.' } },
      result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/retrieve-a-subscription`, path: '/subscriptions/{subscription_id}',
      params: { subscription_id: { in: 'path', type: 'string', required: true } }, result: subscription },
    'products.list': { docs: `${ref}/list-all-product-paths`, path: '/products', result: { ...page, products: ['string'] } },
    'invoices.get': { docs: `${ref}/getinvoicebyid`, path: '/invoices/{invoiceId}',
      params: { invoiceId: { in: 'path', type: 'string', required: true } }, result: invoice },
  },
});
