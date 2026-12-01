import { defineProvider } from '../catalogue.js';

/** Paddle Billing: an API key, live or sandbox, each with its own account, keys and host:
 * https://developer.paddle.com/sdks/sandbox. A 429 states its Retry-After:
 * https://developer.paddle.com/api-reference/about/rate-limiting */
const hosts = ['api.paddle.com', 'sandbox-api.paddle.com'] as const;
const customer = { id: 'string', 'name?': 'string', email: 'string', status: 'string', 'locale?': 'string',
  created_at: 'string', updated_at: 'string' } as const;
const transaction = { id: 'string', status: 'string', 'customer_id?': 'string', 'subscription_id?': 'string',
  currency_code: 'string', 'invoice_number?': 'string', created_at: 'string', 'billed_at?': 'string' } as const;
const subscription = { id: 'string', status: 'string', customer_id: 'string', currency_code: 'string',
  'started_at?': 'string', 'next_billed_at?': 'string', created_at: 'string', updated_at: 'string' } as const;
const product = { id: 'string', name: 'string', 'description?': 'string', type: 'string', status: 'string',
  created_at: 'string', updated_at: 'string' } as const;
const perPage = { in: 'query', type: 'integer', description: '50 by default, at most 200.' } as const;
const ref = 'https://developer.paddle.com/api-reference';

export const paddle = defineProvider({
  id: 'paddle', name: 'Paddle', docs: 'https://developer.paddle.com/api-reference/about/authentication',
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.paddle.com',
    help: 'Live, or the sandbox, a separate account with its own keys.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key from Paddle > My account > Settings > Authentication (pdl_live_… or pdl_sdbx_…), with customer.read, which sign-in reads, and what your calls need: customer.write, transaction.read, subscription.read, product.read. A key expires on the date set when it is made: 90 days later by default, at most a year.' }],
  auth: [{ kind: 'key' }],
  // The account's default version answers a request that names none:
  // https://developer.paddle.com/api-reference/about/versioning
  http: { baseUrl: 'https://{apiHost}', host: hosts, headers: { 'paddle-version': '1' }, retry: {} },
  errors: { detail: 'error.code' },
  // `ts=…;h1=…`, split on `;` then on `=`, one `h1` per secret during a rotation, over `{ts}:{body}`; checked within
  // the five seconds its SDKs default to: https://developer.paddle.com/webhooks/about/signature-verification. Deduped
  // on `event_id`: https://developer.paddle.com/webhooks/about/how-webhooks-work
  webhook: { kind: 'hmac', header: 'paddle-signature', part: 'h1', between: ';', signed: '{timestamp}:{body}',
    timestamp: { part: 'ts', toleranceSeconds: 5 }, deliveryId: { body: ['event_id'] } },
  identify: { request: { path: '/customers', query: { per_page: '1' } } },
  // A list pages from its last entity's id: https://developer.paddle.com/api-reference/about/pagination
  paging: { list: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data', more: 'meta.pagination.has_more' } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers', paging: 'list', records: 'data',
      params: { email: { in: 'query', type: 'string', description: 'Exact email addresses, comma-separated.' },
        search: { in: 'query', type: 'string', description: 'Searches id, name and email.' },
        status: { in: 'query', type: 'string', description: 'active (the default) or archived, comma-separated.' },
        per_page: perPage },
      result: { data: [customer] } },
    'customers.get': { docs: `${ref}/customers/get-customer`, path: '/customers/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: { data: customer } },
    // Makes a customer from an email address and a name.
    'customers.create': { docs: `${ref}/customers/create-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { email: { in: 'body', type: 'string', required: true }, name: { in: 'body', type: 'string', nullable: true } },
      result: { data: customer } },
    // Changes a customer's name or email address; a field left out keeps its value:
    // https://developer.paddle.com/api-reference/about/data-types
    'customers.update': { docs: `${ref}/customers/update-customer`, method: 'PATCH', path: '/customers/{customer_id}',
      kind: 'write',
      params: { customer_id: { in: 'path', type: 'string', required: true },
        name: { in: 'body', type: 'string', nullable: true, description: 'null clears it.' },
        email: { in: 'body', type: 'string' } },
      result: { data: customer } },
    'transactions.list': { docs: `${ref}/transactions/list-transactions`, path: '/transactions', paging: 'list',
      records: 'data',
      params: { customer_id: { in: 'query', type: 'string', description: 'Customer ids, comma-separated.' },
        subscription_id: { in: 'query', type: 'string', description: 'Subscription ids, comma-separated.' },
        status: { in: 'query', type: 'string', description: 'Statuses, comma-separated.' },
        per_page: { in: 'query', type: 'integer', description: '30, the default and the maximum.' } },
      result: { data: [transaction] } },
    'transactions.get': { docs: `${ref}/transactions/get-transaction`, path: '/transactions/{transaction_id}',
      notFound: 'null', params: { transaction_id: { in: 'path', type: 'string', required: true } },
      result: { data: transaction } },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-subscriptions`, path: '/subscriptions', paging: 'list',
      records: 'data',
      params: { customer_id: { in: 'query', type: 'string', description: 'Customer ids, comma-separated.' },
        status: { in: 'query', type: 'string', description: 'Statuses, comma-separated.' },
        per_page: perPage },
      result: { data: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/get-subscription`, path: '/subscriptions/{subscription_id}',
      notFound: 'null', params: { subscription_id: { in: 'path', type: 'string', required: true } },
      result: { data: subscription } },
    'products.list': { docs: `${ref}/products/list-products`, path: '/products', paging: 'list', records: 'data',
      params: { status: { in: 'query', type: 'string', description: 'active (the default) or archived, comma-separated.' },
        per_page: perPage },
      result: { data: [product] } },
  },
});
