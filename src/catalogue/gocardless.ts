import { defineProvider } from '../catalogue.js';

/** GoCardless, live hosts: OAuth 2 for apps that connect other accounts (an app the developer creates in the dashboard,
 * reviewed by GoCardless before it goes live), or an access token for your own account; reads only. The review, 429:
 * https://docs.gocardless.com/docs/partner-integrations/go-live-checklist
 * https://docs.gocardless.com/docs/api-reference/limits */
const customer = { id: 'string', 'created_at?': 'string', 'email?': 'string', 'given_name?': 'string',
  'family_name?': 'string', 'company_name?': 'string', 'country_code?': 'string' } as const;
const payment = { id: 'string', created_at: 'string', amount: 'integer', currency: 'string', status: 'string',
  'charge_date?': 'string', 'description?': 'string', 'links?': { 'mandate?': 'string', 'subscription?': 'string' } } as const;
const subscription = { id: 'string', 'created_at?': 'string', 'name?': 'string', 'amount?': 'integer', 'currency?': 'string',
  'interval_unit?': 'string', 'status?': 'string', 'links?': { 'mandate?': 'string' } } as const;
const refund = { id: 'string', created_at: 'string', amount: 'integer', currency: 'string', status: 'string',
  'reference?': 'string', 'links?': { 'payment?': 'string', 'mandate?': 'string' } } as const;
const payout = { id: 'string', created_at: 'string', amount: 'integer', deducted_fees: 'integer', currency: 'string',
  reference: 'string', status: 'string', 'arrival_date?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Records per page: 50 by default, at most 500.' } } as const;
const id = { in: 'path', type: 'string', required: true } as const;
const ref = 'https://docs.gocardless.com/docs/api-reference';

export const gocardless = defineProvider({
  id: 'gocardless', name: 'GoCardless', docs: `${ref}/oauth-reference`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://connect.gocardless.com/oauth/authorize',
    tokenUrl: 'https://connect.gocardless.com/oauth/access_token', authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'accessToken', title: 'Access token', secret: true,
    help: 'For your own GoCardless account: a live access token from Developers, then Create access token, in your dashboard. An app for other GoCardless accounts connects with OAuth 2, as GoCardless requires.' }],
  identify: { request: { path: '/creditors' } } }],
  // `read_only` "can't create anything"; the access token is permanent and the revoke ends it.
  scopes: { default: ['read_only'] },
  // `token`, "The access token to revoke.": https://docs.gocardless.com/docs/api-reference/oauth-reference.md
  revoke: { url: 'https://connect.gocardless.com/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.gocardless.com', headers: { 'gocardless-version': '2015-07-06', accept: 'application/json' },
    // "ratelimit-reset: Thu, 03 May 2018 16:00:00 GMT": the 429 waits until it; with none, the minute window.
    retry: { defaultWaitMs: 60_000, wait: { header: 'ratelimit-reset', unit: 'httpDate' } } },
  identify: { id: 'tokenAnswer.organisation_id', name: 'tokenAnswer.email' },
  errors: { detail: ['error.errors.0.reason', 'error.type'] },
  // HMAC-SHA256 hex of the raw body in `Webhook-Signature`; a delivery holds several events, each deduped on its
  // own `id`: https://docs.gocardless.com/docs/api-reference/webhooks
  webhook: { kind: 'hmac', header: 'webhook-signature', deliveryId: { each: 'events', body: ['id'] } },
  // Lists page on `after`: https://docs.gocardless.com/docs/api-reference/data-conventions
  paging: { cursor: { kind: 'cursor', next: 'meta.cursors.after', send: { query: 'after' } } },
  operations: {
    'customers.list': { docs: `${ref}/customer`, path: '/customers', paging: 'cursor', records: 'customers', params: limit,
      result: { customers: [customer] } },
    'customers.get': { docs: `${ref}/customer`, path: '/customers/{customer_id}', notFound: 'null', params: { customer_id: id },
      result: { customers: customer } },
    'payments.list': { docs: `${ref}/payment`, path: '/payments', paging: 'cursor', records: 'payments',
      params: { ...limit, customer: { in: 'query', type: 'string', description: 'Only the payments of this customer (its CU id).' } },
      result: { payments: [payment] } },
    'payments.get': { docs: `${ref}/payment`, path: '/payments/{payment_id}', notFound: 'null', params: { payment_id: id },
      result: { payments: payment } },
    'subscriptions.list': { docs: `${ref}/subscription`, path: '/subscriptions', paging: 'cursor', records: 'subscriptions',
      params: { ...limit, customer: { in: 'query', type: 'string', description: 'Only the subscriptions of this customer (its CU id).' } },
      result: { subscriptions: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscription`, path: '/subscriptions/{subscription_id}', notFound: 'null',
      params: { subscription_id: id }, result: { subscriptions: subscription } },
    'refunds.list': { docs: `${ref}/refund`, path: '/refunds', paging: 'cursor', records: 'refunds',
      params: { ...limit, payment: { in: 'query', type: 'string', description: 'Only the refunds of this payment (its PM id).' } },
      result: { refunds: [refund] } },
    'refunds.get': { docs: `${ref}/refund`, path: '/refunds/{refund_id}', notFound: 'null', params: { refund_id: id },
      result: { refunds: refund } },
    'payouts.list': { docs: `${ref}/payout`, path: '/payouts', paging: 'cursor', records: 'payouts', params: limit,
      result: { payouts: [payout] } },
    'payouts.get': { docs: `${ref}/payout`, path: '/payouts/{payout_id}', notFound: 'null', params: { payout_id: id },
      result: { payouts: payout } },
  },
});
