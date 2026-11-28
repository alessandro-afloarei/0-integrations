import { defineProvider } from '../catalogue.js';

/** Maxio Advanced Billing (formerly Chargify): a site's API key as the Basic user, "X" the password, on the site's host
 * (`<subdomain>.chargify.com`, or `<site>.ebilling.maxio.com` for EU hosting). A 429 asks for a pause of a few minutes,
 * so nothing is retried. Webhooks sign the raw form body with the site's shared key; the delivery's `id`, a form
 * field, is not read. Every fact is on https://developers.maxio.com/llms-full.txt, under each section's Source URL. */
const customer = { id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
  'organization?': 'string', 'reference?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const invoice = { uid: 'string', 'number?': 'string', 'status?': 'string', 'customer_id?': 'integer', 'subscription_id?': 'integer',
  'currency?': 'string', 'total_amount?': 'string', 'due_date?': 'string' } as const;
const subscription = { id: 'integer', 'state?': 'string', 'customer?': { 'id?': 'integer' },
  'product?': { 'id?': 'integer', 'name?': 'string' }, 'current_period_ends_at?': 'string', 'created_at?': 'string',
  'updated_at?': 'string' } as const;
const product = { id: 'integer', 'name?': 'string', 'handle?': 'string', 'description?': 'string', 'price_in_cents?': 'integer',
  'interval?': 'integer', 'interval_unit?': 'string', 'created_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default (50 for customers), at most 200.' } } as const;
const ref = 'https://developers.maxio.com/http/advanced-billing-api/api-endpoints';

export const maxio = defineProvider({
  id: 'maxio', name: 'Maxio Advanced Billing', docs: 'https://developers.maxio.com/http/getting-started/authentication',
  categories: ['finance'],
  fields: [{ name: 'host', title: 'Site host',
    help: 'Your site\'s API host: <subdomain>.chargify.com, or <site>.ebilling.maxio.com if your account is hosted in the EU.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key of the site, from Config, Integrations, API Keys. It reaches that site only.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', 'X'] } }],
  http: { baseUrl: 'https://{host}', host: ['*.chargify.com', '*.ebilling.maxio.com'],
    headers: { 'content-type': 'application/json' } },
  identify: { request: { path: '/site.json' }, id: 'site.id', name: ['site.name', 'site.subdomain'] },
  paging: { page: { kind: 'page', send: { query: 'page' } }, invoices: { kind: 'page', send: { query: 'page' }, list: 'invoices' } },
  webhook: { kind: 'hmac', header: 'x-chargify-webhook-signature-hmac-sha-256' },
  operations: {
    'customers.list': { docs: `${ref}/customers/list-customers`, path: '/customers.json', paging: 'page',
      params: { ...perPage, q: { in: 'query', type: 'string', description: 'A search: an email, an ID, a reference or an organization.' } },
      result: [{ customer }] },
    'customers.get': { docs: `${ref}/customers/read-customer`, path: '/customers/{id}.json',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: { customer } },
    // Creates a customer with contact and address fields alone: nothing is charged and no payment profile is made.
    'customers.create': { docs: `${ref}/customers/create-customer`, method: 'POST', path: '/customers.json', kind: 'write',
      params: { customer: { in: 'body', required: true, type: { first_name: 'string', last_name: 'string', email: 'string',
        'organization?': 'string', 'reference?': 'string', 'phone?': 'string', 'address?': 'string', 'address_2?': 'string',
        'city?': 'string', 'state?': 'string', 'zip?': 'string', 'country?': 'string' } } },
      result: { customer } },
    'invoices.list': { docs: `${ref}/invoices/list-invoices`, path: '/invoices.json', paging: 'invoices', records: 'invoices',
      params: { ...perPage, subscription_id: { in: 'query', type: 'integer' } }, result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/read-invoice`, path: '/invoices/{uid}.json',
      params: { uid: { in: 'path', type: 'string', required: true, description: 'The invoice uid (inv_…), not its number.' } },
      result: invoice },
    // Creates an ad hoc invoice as a draft (`status: 'draft'`): a draft is not issued, so no payment is attempted and
    // no email is sent until someone issues it.
    'invoices.create': { docs: `${ref}/invoices/create-invoice`, method: 'POST', path: '/subscriptions/{subscription_id}/invoices.json',
      kind: 'write',
      params: { subscription_id: { in: 'path', type: 'integer', required: true },
        invoice: { in: 'body', required: true, type: { status: 'draft', 'line_items?': [{ title: 'string', quantity: 'number',
          unit_price: 'string', 'description?': 'string' }], 'memo?': 'string', 'net_terms?': 'integer' },
          description: 'Each line item, at a minimum, must include a title, a quantity and a unit price.' } },
      result: { invoice } },
    'subscriptions.list': { docs: `${ref}/subscriptions/list-subscriptions`, path: '/subscriptions.json', paging: 'page',
      params: { ...perPage, customer_id: { in: 'query', type: 'integer' } }, result: [{ subscription }] },
    'subscriptions.get': { docs: `${ref}/subscriptions/read-subscription`, path: '/subscriptions/{subscription_id}.json',
      params: { subscription_id: { in: 'path', type: 'integer', required: true } }, result: { subscription } },
    'products.list': { docs: `${ref}/products/list-products`, path: '/products.json', paging: 'page', params: perPage,
      result: [{ product }] },
  },
});
