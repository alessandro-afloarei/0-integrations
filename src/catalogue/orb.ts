import { defineProvider } from '../catalogue.js';

/** Orb, usage-based billing: an API key as Bearer, `GET /ping` checks it:
 * https://docs.withorb.com/api-reference/orb-openapi.json. Lists page by `cursor` while `has_more` holds; a 429 is
 * retried: https://docs.withorb.com/api-reference/pagination, https://docs.withorb.com/api-reference/rate-limits. The
 * invoice create makes a draft only (`will_auto_issue: false`): the call issues, sends and charges nothing. */
const ref = 'https://docs.withorb.com/api-reference';
const customer = { id: 'string', 'external_customer_id?': 'string', 'name?': 'string', 'email?': 'string', 'currency?': 'string',
  'timezone?': 'string', 'created_at?': 'string', 'balance?': 'string' } as const;
const invoice = { id: 'string', 'invoice_number?': 'string', 'status?': 'string', 'customer?': { 'id?': 'string',
  'external_customer_id?': 'string' }, 'currency?': 'string', 'total?': 'string', 'due_date?': 'string',
  'created_at?': 'string' } as const;
const subscription = { id: 'string', 'name?': 'string', 'status?': 'string', 'customer?': { 'id?': 'string',
  'external_customer_id?': 'string' }, 'plan?': { 'id?': 'string', 'name?': 'string' }, 'start_date?': 'string',
  'end_date?': 'string', 'created_at?': 'string' } as const;
const limit = { in: 'query', type: 'integer', description: '20 by default, 100 at most.' } as const;
const byCustomer = { customer_id: { in: 'query', type: 'string' }, external_customer_id: { in: 'query', type: 'string' } } as const;
const address = { country: 'string', 'line1?': 'string', 'line2?': 'string', 'city?': 'string', 'state?': 'string',
  'postal_code?': 'string' } as const;

export const orb = defineProvider({
  id: 'orb', name: 'Orb', docs: `${ref}/availability/check-availability`,
  categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An API key issued in Orb\'s web application.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.withorb.com/v1', retry: {} },
  identify: { request: { path: '/ping' } },
  // `v1=` and the hex HMAC of `v1:{X-Orb-Timestamp}:{raw request body}`; "The header may carry several space-separated
  // signatures during a secret rotation"; the ISO 8601 timestamp is checked, as the page asks, within the library's 300
  // seconds (its page states no window): https://docs.withorb.com/api-reference/orb-openapi.json.
  // Deduped on the event's `id`: https://docs.withorb.com/integrations-and-exports/webhooks/delivery
  webhook: { kind: 'hmac', header: 'x-orb-signature', part: 'v1', between: ' ', signed: 'v1:{timestamp}:{body}',
    timestamp: { header: 'x-orb-timestamp', unit: 'iso8601' }, deliveryId: { body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'pagination_metadata.next_cursor', more: 'pagination_metadata.has_more',
    send: { query: 'cursor' } } },
  operations: {
    'customers.list': { docs: `${ref}/customer/list-customers`, path: '/customers', paging: 'cursor', records: 'data',
      params: { limit }, result: { data: [customer] } },
    'customers.get': { docs: `${ref}/customer/fetch-customer`, path: '/customers/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: customer },
    // Records a customer with contact and address fields only (no payment provider, no auto-collection): it charges
    // no one and sends nothing.
    'customers.create': { docs: `${ref}/customer/create-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { name: { in: 'body', type: 'string', required: true }, email: { in: 'body', type: 'string', required: true,
        description: 'Orb\'s address for the customer\'s notifications and receipts.' },
      external_customer_id: { in: 'body', type: 'string', description: 'Your own id for the customer, usable as its alias.' },
      timezone: { in: 'body', type: 'string', description: 'An IANA zone; it cannot be changed after the create.' },
      billing_address: { in: 'body', type: address }, shipping_address: { in: 'body', type: address } },
      result: customer },
    'invoices.list': { docs: `${ref}/invoice/list-invoices`, path: '/invoices', paging: 'cursor', records: 'data',
      params: { ...byCustomer, subscription_id: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['draft', 'issued', 'paid', 'synced', 'void'],
        description: 'Without it, "this only returns invoices that are issued, paid, or synced": drafts only with draft.' }, limit },
      result: { data: [invoice] } },
    'invoices.get': { docs: `${ref}/invoice/fetch-invoice`, path: '/invoices/{invoice_id}', notFound: 'null',
      params: { invoice_id: { in: 'path', type: 'string', required: true } }, result: invoice },
    // Creates a one-off invoice as a draft: `will_auto_issue: false` ("the resulting invoice will require manual review
    // to issue"), so the call issues, sends and charges nothing.
    'invoices.create': { docs: `${ref}/invoice/create-a-one-off-invoice`, method: 'POST', path: '/invoices', kind: 'write',
      anyOf: [['customer_id'], ['external_customer_id']],
      params: { customer_id: { in: 'body', type: 'string' }, external_customer_id: { in: 'body', type: 'string' },
        currency: { in: 'body', type: 'string', required: true, description: 'ISO 4217; the customer\'s currency where it has one.' },
        invoice_date: { in: 'body', type: 'string', required: true,
          description: 'An ISO 8601 date or timestamp in the customer\'s zone, at most a year ahead.' },
        line_items: { in: 'body', required: true, type: [{ name: 'string', quantity: 'number', start_date: 'string', end_date: 'string',
          item_id: 'string', model_type: 'unit', unit_config: { unit_amount: 'string' } }],
          description: 'At least one line: each its name, quantity, service dates, Orb item id and unit price (unit_amount, a decimal string).' },
        memo: { in: 'body', type: 'string' },
        will_auto_issue: { in: 'body', type: false, required: true, description: 'Always false: the invoice stays a draft.' } },
      result: invoice },
    'subscriptions.list': { docs: `${ref}/subscription/list-subscriptions`, path: '/subscriptions', paging: 'cursor', records: 'data',
      params: { ...byCustomer, status: { in: 'query', type: 'string', enum: ['active', 'ended', 'upcoming'] }, limit },
      result: { data: [subscription] } },
    'subscriptions.get': { docs: `${ref}/subscription/fetch-subscription`, path: '/subscriptions/{subscription_id}', notFound: 'null',
      params: { subscription_id: { in: 'path', type: 'string', required: true } }, result: subscription },
    'plans.list': { docs: `${ref}/plan/list-plans`, path: '/plans', paging: 'cursor', records: 'data',
      params: { status: { in: 'query', type: 'string', enum: ['active', 'archived', 'draft'] }, limit },
      result: { data: [{ id: 'string', 'name?': 'string', 'external_plan_id?': 'string', 'status?': 'string', 'currency?': 'string',
        'description?': 'string', 'created_at?': 'string' }] } },
  },
});
