import { defineProvider } from '../catalogue.js';

/** Lago Cloud, usage-based billing: an organization API key as Bearer, on the US or the EU cluster
 * (https://swagger.getlago.com/openapi.yaml). A 429 waits the `X-RateLimit-Reset` seconds:
 * https://getlago.com/docs/api-reference/rate-limits. Nothing here charges anyone or sends an invoice. Webhooks: create
 * the endpoint with `standard_webhooks`: https://getlago.com/docs/api-reference/webhooks/format---signature */
const ref = 'https://getlago.com/docs/api-reference';
/** The two Lago Cloud clusters (the OpenAPI file's `servers`). */
const hosts = ['api.getlago.com', 'api.eu.getlago.com'] as const;
const perPage = { in: 'query', type: 'integer', description: '100 by default, 200 at most.' } as const;
const meta = { meta: { 'current_page?': 'integer', total_pages: 'integer', 'total_count?': 'integer' } } as const;
const customer = { lago_id: 'string', external_id: 'string', 'name?': 'string', 'email?': 'string', 'legal_name?': 'string',
  'country?': 'string', 'currency?': 'string', 'created_at?': 'string' } as const;
const invoice = { lago_id: 'string', 'number?': 'string', 'status?': 'string', 'payment_status?': 'string', 'currency?': 'string',
  'total_amount_cents?': 'integer', 'issuing_date?': 'string', 'created_at?': 'string' } as const;
const payment = { lago_id: 'string', 'external_customer_id?': 'string', 'invoice_ids?': ['string'], 'status?': 'string',
  'payment_status?': 'string', 'type?': 'string', 'payable_type?': 'string', 'lago_payable_id?': 'string' } as const;
const subscription = { lago_id: 'string', external_id: 'string', 'external_customer_id?': 'string', 'name?': 'string',
  'plan_code?': 'string', 'status?': 'string', 'started_at?': 'string', 'created_at?': 'string' } as const;
const externalCustomerId = { in: 'query', type: 'string', description: 'Only this customer\'s (your own id for the customer).' } as const;

export const lago = defineProvider({
  id: 'lago', name: 'Lago', docs: 'https://getlago.com/docs/auth',
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Lago cluster', choices: hosts, default: 'api.getlago.com',
    help: 'The cluster your organization is on: api.getlago.com (US) or api.eu.getlago.com (EU).' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An organization API key from Developers, API keys; your organization\'s keys share one rate limit.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/api/v1', host: hosts, headers: { 'content-type': 'application/json' },
    retry: { wait: { header: 'x-ratelimit-reset', unit: 's' } } },
  errors: { detail: 'code' },
  // "This endpoint retrieves your own organization's settings" (GET /organizations in the OpenAPI file).
  identify: { request: { path: '/organizations' }, id: 'organization.lago_id', name: 'organization.name' },
  // `webhook-id` "stays the same when the message is sent again".
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { customers: { kind: 'page', send: { query: 'page' }, list: 'customers', total: { pages: 'meta.total_pages' } },
    invoices: { kind: 'page', send: { query: 'page' }, list: 'invoices', total: { pages: 'meta.total_pages' } },
    payments: { kind: 'page', send: { query: 'page' }, list: 'payments', total: { pages: 'meta.total_pages' } },
    subscriptions: { kind: 'page', send: { query: 'page' }, list: 'subscriptions', total: { pages: 'meta.total_pages' } },
    plans: { kind: 'page', send: { query: 'page' }, list: 'plans', total: { pages: 'meta.total_pages' } } },
  operations: {
    'customers.list': { docs: `${ref}/customers/get-all`, path: '/customers', paging: 'customers', records: 'customers',
      params: { external_id: { in: 'query', type: 'string' }, search_term: { in: 'query', type: 'string',
        description: 'Matches the name, first or last name, legal name, external id or email.' }, per_page: perPage },
      result: { customers: [customer], ...meta } },
    'customers.get': { docs: `${ref}/customers/get-specific`, path: '/customers/{external_customer_id}', notFound: 'null',
      params: { external_customer_id: { in: 'path', type: 'string', required: true, description: 'Your own id for the customer.' } },
      result: { customer } },
    // Creates a customer, or updates the one with this `external_id`, changing only the fields sent (an upsert). It
    // records contact and address fields only: it charges no one and sends nothing.
    'customers.create': { docs: `${ref}/customers/create`, method: 'POST', path: '/customers', kind: 'write',
      params: { customer: { in: 'body', required: true, type: { external_id: 'string', 'name?': 'string', 'firstname?': 'string',
        'lastname?': 'string', 'legal_name?': 'string', 'email?': 'string', 'phone?': 'string', 'url?': 'string',
        'address_line1?': 'string', 'address_line2?': 'string', 'city?': 'string', 'state?': 'string', 'zipcode?': 'string',
        'country?': 'string' }, description: 'external_id is your own unique id for the customer; country is ISO 3166-1 alpha-2.' } },
      result: { customer } },
    'invoices.list': { docs: `${ref}/invoices/get-all`, path: '/invoices', paging: 'invoices', records: 'invoices',
      params: { external_customer_id: externalCustomerId, status: { in: 'query', type: 'string',
        enum: ['draft', 'finalized', 'failed', 'pending', 'voided'] }, per_page: perPage },
      result: { invoices: [invoice], ...meta } },
    'invoices.get': { docs: `${ref}/invoices/get-specific`, path: '/invoices/{lago_id}', notFound: 'null',
      params: { lago_id: { in: 'path', type: 'string', required: true } }, result: { invoice } },
    'payments.list': { docs: `${ref}/payments/get-all`, path: '/payments', paging: 'payments', records: 'payments',
      params: { external_customer_id: externalCustomerId, invoice_id: { in: 'query', type: 'string' }, per_page: perPage },
      result: { payments: [payment], ...meta } },
    'payments.get': { docs: `${ref}/payments/get-specific`, path: '/payments/{lago_id}', notFound: 'null',
      params: { lago_id: { in: 'path', type: 'string', required: true } }, result: { payment } },
    // "If the field is not defined, Lago will return only `active` subscriptions" (its status[] filter is left out).
    'subscriptions.list': { docs: `${ref}/subscriptions/get-all`, path: '/subscriptions', paging: 'subscriptions',
      records: 'subscriptions', params: { external_customer_id: externalCustomerId, plan_code: { in: 'query', type: 'string' },
        per_page: perPage },
      result: { subscriptions: [subscription], ...meta } },
    'subscriptions.get': { docs: `${ref}/subscriptions/get-specific`, path: '/subscriptions/{external_id}', notFound: 'null',
      params: { external_id: { in: 'path', type: 'string', required: true, description: 'Your own id for the subscription.' },
        status: { in: 'query', type: 'string', enum: ['active', 'terminated', 'pending', 'canceled', 'incomplete'],
          description: '"By default, this endpoint only returns `active` subscriptions": another status here.' } },
      result: { subscription } },
    'plans.list': { docs: `${ref}/plans/get-all-plans`, path: '/plans', paging: 'plans', records: 'plans', params: { per_page: perPage },
      result: { plans: [{ lago_id: 'string', 'name?': 'string', 'code?': 'string', 'description?': 'string',
        'interval?': 'string', 'amount_cents?': 'integer', 'amount_currency?': 'string', 'created_at?': 'string' }], ...meta } },
  },
});
