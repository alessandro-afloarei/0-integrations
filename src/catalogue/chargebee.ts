import { defineProvider } from '../catalogue.js';

/** Chargebee Billing (API v2, Product Catalog 2.0): a site's API key as the Basic user, on the site's own host; writes
 * are form-encoded. A 429 waits out the per-minute limit, its `Retry-After` first:
 * https://apidocs.chargebee.com/docs/api/error-handling. Webhooks carry no signature: the URL is protected by the user
 * and password set in Webhook Settings, and each event's `id` dedupes: https://apidocs.chargebee.com/docs/api/events */
const customer = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'company?': 'string',
  'phone?': 'string', created_at: 'integer', 'updated_at?': 'integer' } as const;
const invoice = { id: 'string', customer_id: 'string', 'subscription_id?': 'string', status: 'string', 'date?': 'integer',
  'total?': 'integer', 'amount_due?': 'integer', currency_code: 'string' } as const;
const transaction = { id: 'string', 'customer_id?': 'string', 'subscription_id?': 'string', type: 'string', 'date?': 'integer',
  'amount?': 'integer', currency_code: 'string', 'status?': 'string' } as const;
const subscription = { id: 'string', customer_id: 'string', status: 'string', currency_code: 'string',
  'current_term_end?': 'integer', 'created_at?': 'integer', 'updated_at?': 'integer' } as const;
const item = { id: 'string', name: 'string', 'description?': 'string', 'status?': 'string', type: 'string',
  'item_family_id?': 'string', 'updated_at?': 'integer' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '10 by default, at most 100.' } } as const;
const ref = 'https://apidocs.chargebee.com/docs/api';

export const chargebee = defineProvider({
  id: 'chargebee', name: 'Chargebee', docs: `${ref}/auth`,
  categories: ['finance'],
  fields: [{ name: 'site', title: 'Site name',
    help: 'Your Chargebee site name, the part before .chargebee.com (such as acme-test). A test site and a live site are two sites, each with its own keys.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From Settings, Configure Chargebee, API Keys and Webhooks. A Read-only: All key reads everything here; a Read-only: Restricted key reads invoices and transactions only with read-only access to transactional data, and items with read-only access to the Product Catalog. Creating a customer needs a full-access key, which reaches every resource, payments included.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://{site}.chargebee.com/api/v2', host: '*.chargebee.com', retry: { defaultWaitMs: 60_000 } },
  errors: { detail: 'api_error_code' },
  // No endpoint names the site: a list of one customer checks the key.
  identify: { request: { path: '/customers', query: { limit: '1' } } },
  paging: { nextOffset: { kind: 'cursor', next: 'next_offset', send: { query: 'offset' } } },
  webhook: { kind: 'basic', deliveryId: { body: ['id'] } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers', paging: 'nextOffset', records: 'list',
      params: { ...limit, 'email[is]': { in: 'query', type: 'string', description: 'Only the customers with this email.' } },
      result: { list: [{ customer }] } },
    'customers.get': { docs: `${ref}/customers/retrieve-a-customer`, path: '/customers/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: { customer } },
    // Creates a customer with contact fields alone: no card, payment method or payment source, so nothing is charged.
    // The site's own email notifications, such as the "Customer created" welcome email when the site has switched it on,
    // go to `email`; the create takes no parameter that stops them:
    // https://www.chargebee.com/docs/billing/2.0/customers/email-notifications-list
    'customers.create': { docs: `${ref}/customers/create-a-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { id: { in: 'form', type: 'string', description: 'Chargebee makes one when left out.' },
        first_name: { in: 'form', type: 'string' }, last_name: { in: 'form', type: 'string' },
        email: { in: 'form', type: 'string', description: 'Configured email notifications are sent to this email address: a site that has switched on its "Customer created" welcome email (Welcome email for customer creation) emails it when this call creates the customer.' },
        phone: { in: 'form', type: 'string' }, company: { in: 'form', type: 'string' } },
      result: { customer } },
    'invoices.list': { docs: `${ref}/invoices/list-invoices`, path: '/invoices', paging: 'nextOffset', records: 'list',
      params: limit, result: { list: [{ invoice }] } },
    'invoices.get': { docs: `${ref}/invoices/retrieve-an-invoice`, path: '/invoices/{invoice_id}', notFound: 'null',
      params: { invoice_id: { in: 'path', type: 'string', required: true } }, result: { invoice } },
    'transactions.list': { docs: `${ref}/transactions/list-transactions`, path: '/transactions', paging: 'nextOffset', records: 'list',
      params: limit, result: { list: [{ transaction }] } },
    'transactions.get': { docs: `${ref}/transactions/retrieve-a-transaction`, path: '/transactions/{transaction_id}',
      notFound: 'null', params: { transaction_id: { in: 'path', type: 'string', required: true } }, result: { transaction } },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-subscriptions`, path: '/subscriptions', paging: 'nextOffset',
      records: 'list', params: limit, result: { list: [{ subscription }] } },
    'subscriptions.get': { docs: `${ref}/subscriptions/retrieve-a-subscription`, path: '/subscriptions/{subscription_id}',
      notFound: 'null', params: { subscription_id: { in: 'path', type: 'string', required: true } }, result: { subscription } },
    'items.list': { docs: `${ref}/items/list-items`, path: '/items', paging: 'nextOffset', records: 'list', params: limit,
      result: { list: [{ item }] } },
  },
});
