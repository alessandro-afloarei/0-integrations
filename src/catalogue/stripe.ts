import { defineProvider } from '../catalogue.js';

/** Stripe: a secret or restricted key as a bearer token; `GET /v1/balance` checks it
 * (https://docs.stripe.com/api/balance/balance_retrieve). Webhooks sign `t.body` with HMAC-SHA256 in
 * `Stripe-Signature: t=…,v1=…`, one `v1` per active secret while one rolls (https://docs.stripe.com/webhooks). An
 * answer with `Stripe-Should-Retry: false` is never retried: https://docs.stripe.com/error-low-level#should-retry */
const address = { 'line1?': 'string', 'line2?': 'string', 'city?': 'string', 'state?': 'string', 'postal_code?': 'string',
  'country?': 'string' } as const;
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'phone?': 'string', 'description?': 'string',
  'address?': address, 'created?': 'integer' } as const;
const invoice = { id: 'string', 'customer?': 'string', 'status?': 'string', 'number?': 'string', 'currency?': 'string',
  'total?': 'integer', 'hosted_invoice_url?': 'string', 'created?': 'integer' } as const;
const charge = { id: 'string', 'amount?': 'integer', 'currency?': 'string', 'status?': 'string', 'paid?': 'boolean',
  'customer?': 'string', 'description?': 'string', 'created?': 'integer' } as const;
const subscription = { id: 'string', 'customer?': 'string', 'status?': 'string', 'currency?': 'string',
  'cancel_at_period_end?': 'boolean', 'start_date?': 'integer', 'created?': 'integer' } as const;
const product = { id: 'string', 'name?': 'string', 'active?': 'boolean', 'description?': 'string',
  'default_price?': 'string', 'created?': 'integer', 'updated?': 'integer' } as const;
const id = { in: 'path', type: 'string', required: true } as const;
const limit = { in: 'query', type: 'integer', description: '1 to 100, 10 by default.' } as const;
const byCustomer = { in: 'query', type: 'string', description: 'Only those of this customer ID.' } as const;
/** The contact and address fields of a customer: no payment method, source or balance. */
const contact = { name: { in: 'form', type: 'string' }, email: { in: 'form', type: 'string' },
  phone: { in: 'form', type: 'string' }, description: { in: 'form', type: 'string' },
  'address[line1]': { in: 'form', type: 'string' }, 'address[line2]': { in: 'form', type: 'string' },
  'address[city]': { in: 'form', type: 'string' }, 'address[state]': { in: 'form', type: 'string' },
  'address[postal_code]': { in: 'form', type: 'string' },
  'address[country]': { in: 'form', type: 'string', description: 'A two-letter country code for tax features.' } } as const;
const ref = 'https://docs.stripe.com/api';

export const stripe = defineProvider({
  id: 'stripe', name: 'Stripe', docs: 'https://docs.stripe.com/api/authentication',
  categories: ['finance'],
  fields: [{ name: 'secretKey', title: 'Secret key', secret: true,
    help: 'A restricted key (rk_…) with Read on Balance, which sign-in reads; Write on Customers and Invoices and Read on Charges and Refunds, Subscriptions and Products for the declared calls. Write on Invoices also lets the key finalize, send and pay an invoice, which the entry does not declare. Stripe recommends it over a secret key (sk_…).' }],
  auth: [{ kind: 'key' }],
  // Bodies are form-encoded (https://docs.stripe.com/api). The version is pinned: a request without one takes the
  // account's default (https://docs.stripe.com/api/versioning).
  http: { baseUrl: 'https://api.stripe.com/v1', headers: { 'stripe-version': '2026-11-18.endive' },
    retry: { unless: [{ header: 'stripe-should-retry', equals: 'false' }] } },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/balance' } },
  webhook: { kind: 'hmac', header: 'stripe-signature', signed: '{timestamp}.{body}', part: 'v1', timestamp: { part: 't' },
    deliveryId: { body: ['id'] } },
  // Lists walk by `starting_after`, the last record's id, while `has_more`: https://docs.stripe.com/api/pagination
  paging: { after: { kind: 'last', next: 'id', send: { query: 'starting_after' }, list: 'data', more: 'has_more' } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list`, path: '/customers', paging: 'after', records: 'data',
      params: { email: { in: 'query', type: 'string', description: 'Only the customers with this exact email (case-sensitive).' }, limit },
      result: { data: [customer] } },
    'customers.get': { docs: `${ref}/customers/retrieve`, path: '/customers/{id}', params: { id }, result: customer },
    // Creates a customer from its contact and address fields; it moves no money.
    'customers.create': { docs: `${ref}/customers/create`, method: 'POST', path: '/customers', kind: 'write',
      params: contact, result: customer },
    // Changes the fields it names on a customer, leaving the others as they are.
    'customers.update': { docs: `${ref}/customers/update`, method: 'POST', path: '/customers/{id}', kind: 'write',
      params: { id, ...contact }, result: customer },
    'invoices.list': { docs: `${ref}/invoices/list`, path: '/invoices', paging: 'after', records: 'data',
      params: { customer: byCustomer, status: { in: 'query', type: 'string', enum: ['draft', 'open', 'paid', 'uncollectible', 'void'] },
        limit },
      result: { data: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/retrieve`, path: '/invoices/{id}', params: { id }, result: invoice },
    // Creates a draft invoice for a customer; `auto_advance: false` keeps it a draft until it is finalized by hand, so
    // the call itself sends and charges nothing.
    'invoices.create': { docs: `${ref}/invoices/create`, method: 'POST', path: '/invoices', kind: 'write',
      params: { customer: { in: 'form', type: 'string', required: true, description: 'The ID of the customer to bill.' },
        auto_advance: { in: 'form', type: false, required: true },
        currency: { in: 'form', type: 'string', description: 'The customer\'s currency by default.' },
        description: { in: 'form', type: 'string' } },
      result: invoice },
    'charges.list': { docs: `${ref}/charges/list`, path: '/charges', paging: 'after', records: 'data',
      params: { customer: byCustomer, limit }, result: { data: [charge] } },
    'charges.get': { docs: `${ref}/charges/retrieve`, path: '/charges/{id}', params: { id }, result: charge },
    'subscriptions.list': { docs: `${ref}/subscriptions/list`, path: '/subscriptions', paging: 'after', records: 'data',
      params: { customer: byCustomer, limit,
        status: { in: 'query', type: 'string', enum: ['active', 'all', 'canceled', 'ended', 'incomplete', 'incomplete_expired',
          'past_due', 'paused', 'trialing', 'unpaid'], description: 'Those not canceled by default.' } },
      result: { data: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/retrieve`, path: '/subscriptions/{id}', params: { id },
      result: subscription },
    'products.list': { docs: `${ref}/products/list`, path: '/products', paging: 'after', records: 'data',
      params: { active: { in: 'query', type: 'boolean' }, limit }, result: { data: [product] } },
  },
});
