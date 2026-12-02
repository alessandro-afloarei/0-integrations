import { defineProvider } from '../catalogue.js';

/** Razorpay: OAuth 2 for a Technology Partner's app, India only (the provider issues the client after its partner
 * review: sign up through support first), or your own key id and secret; reads only. A 429 is retried with backoff;
 * lists page by `skip` and `count`: https://razorpay.com/docs/api/understand
 * https://razorpay.com/docs/partners/technology-partners/onboard-businesses/integrate-oauth/integration-steps */
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'contact?': 'string', 'gstin?': 'string',
  'created_at?': 'integer' } as const;
const invoice = { id: 'string', 'invoice_number?': 'string', 'customer_id?': 'string', 'status?': 'string', 'amount?': 'integer',
  'currency?': 'string', 'short_url?': 'string', 'issued_at?': 'integer' } as const;
const payment = { id: 'string', 'amount?': 'integer', 'currency?': 'string', 'status?': 'string', 'method?': 'string',
  'order_id?': 'string', 'captured?': 'boolean', 'created_at?': 'integer' } as const;
const subscription = { id: 'string', 'plan_id?': 'string', 'customer_id?': 'string', 'status?': 'string',
  'current_start?': 'integer', 'current_end?': 'integer', 'total_count?': 'integer', 'paid_count?': 'integer' } as const;
const plan = { id: 'string', 'period?': 'string', 'interval?': 'integer', 'item?': 'unknown', 'created_at?': 'integer' } as const;
const count = { count: { in: 'query', type: 'integer', description: 'Records per page: 10 by default, at most 100.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://razorpay.com/docs/api';

export const razorpay = defineProvider({
  id: 'razorpay', name: 'Razorpay', docs: `${ref}/authentication`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.razorpay.com/authorize', tokenUrl: 'https://auth.razorpay.com/token',
    json: true, authorizeParams: { response_type: 'code' } },
  { kind: 'key', send: { basic: ['{keyId}', '{keySecret}'] },
    fields: [{ name: 'keyId', title: 'Key ID' }, { name: 'keySecret', title: 'Key secret', secret: true,
      help: 'For your own Razorpay account: the key id and secret from API Keys in the Dashboard (live or test mode). A Technology Partner\'s app for other businesses connects with OAuth 2, as Razorpay requires.' }],
    identify: { request: { path: '/customers', query: { count: '1' } } } }],
  // `read_only` gives every GET; `read_write` would also create payments and refunds.
  scopes: { default: ['read_only'] },
  // "Use the following endpoint to revoke a token.": JSON, the client in it, `token_type_hint` mandatory; the refresh
  // token, as RFC 7009 §2.1 reads a page that names neither. Every grant holds one: "Once the sub-merchant authorises,
  // the following tokens become available" names `refresh_token` beside `access_token`, and a refresh answers "The new
  // refresh token", so the access token is never needed instead:
  // https://razorpay.com/docs/partners/technology-partners/onboard-businesses/integrate-oauth/integration-steps.md
  revoke: { client: { url: 'https://auth.razorpay.com/revoke', token: 'refresh', json: true,
    body: { client_id: '{clientId}', client_secret: '{clientSecret}', token_type_hint: 'refresh_token', token: '{token}' } } },
  http: { baseUrl: 'https://api.razorpay.com/v1', retry: {} },
  identify: { id: 'tokenAnswer.razorpay_account_id' },
  errors: { detail: 'error.code' },
  // HMAC-SHA256 hex of the raw body in `X-Razorpay-Signature`, keyed with the webhook secret. Its dedupe key,
  // `x-razorpay-event-id`, is a header the signature does not cover: https://razorpay.com/docs/webhooks/validate-test
  webhook: { kind: 'hmac', header: 'x-razorpay-signature' },
  paging: { skip: { kind: 'offset', send: { query: 'skip' }, list: 'items' } },
  operations: {
    'customers.list': { docs: `${ref}/customers/fetch-all`, path: '/customers', paging: 'skip', records: 'items', params: count,
      result: { items: [customer] } },
    'customers.get': { docs: `${ref}/customers/fetch-with-id`, path: '/customers/{id}', notFound: 'null', params: id,
      result: customer },
    'invoices.list': { docs: `${ref}/payments/invoices/fetch-all`, path: '/invoices', paging: 'skip', records: 'items',
      params: { ...count, customer_id: { in: 'query', type: 'string', description: 'Only the invoices of this customer.' } },
      result: { items: [invoice] } },
    'invoices.get': { docs: `${ref}/payments/invoices/fetch-with-id`, path: '/invoices/{id}', notFound: 'null', params: id,
      result: invoice },
    'payments.list': { docs: `${ref}/payments/fetch-all-payments`, path: '/payments', paging: 'skip', records: 'items',
      params: count, result: { items: [payment] } },
    'payments.get': { docs: `${ref}/payments/fetch-with-id`, path: '/payments/{id}', notFound: 'null', params: id, result: payment },
    'subscriptions.list': { docs: `${ref}/payments/subscriptions/fetch-subscriptions`, path: '/subscriptions', paging: 'skip',
      records: 'items', params: { ...count, plan_id: { in: 'query', type: 'string' } }, result: { items: [subscription] } },
    'subscriptions.get': { docs: `${ref}/payments/subscriptions/fetch-subscription-id`, path: '/subscriptions/{id}',
      notFound: 'null', params: id, result: subscription },
    'plans.list': { docs: `${ref}/payments/subscriptions/fetch-all-plans`, path: '/plans', paging: 'skip', records: 'items',
      params: count, result: { items: [plan] } },
  },
});
