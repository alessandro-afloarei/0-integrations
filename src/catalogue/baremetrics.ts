import { defineProvider } from '../catalogue.js';

/** Baremetrics, revenue analytics: the API key as Bearer, on production or the sandbox (each with its own key):
 * https://developers.baremetrics.com/openapi.json. Every object sits under a source (GET /v1/sources). Lists answer one
 * page (30 records unless `per_page` asks up to 200): https://developers.baremetrics.com/reference/pagination. Its
 * charge and refund imports record history for its metrics and are not declared; nothing here charges anyone. */
const ref = 'https://developers.baremetrics.com/reference';
/** Production and the sandbox: https://developers.baremetrics.com/reference/sandbox */
const hosts = ['api.baremetrics.com', 'api-sandbox.baremetrics.com'] as const;
const sourceId = { in: 'path', type: 'string', required: true, description: 'The source the object belongs to: an id from sources.list.' } as const;
const oid = { in: 'path', type: 'string', required: true } as const;
const page = { per_page: { in: 'query', type: 'integer', description: '30 by default, 200 at most.' },
  page: { in: 'query', type: 'integer', description: 'The page to answer (no page says whether they count from 0 or 1).' } } as const;
const meta = { 'meta?': { 'pagination?': { 'has_more?': 'boolean', 'page?': 'integer', 'per_page?': 'integer' } } } as const;
const customer = { oid: 'string', 'source_id?': 'string', 'name?': 'string', 'email?': 'string', 'notes?': 'string',
  'created?': 'integer', 'is_active?': 'boolean', 'current_mrr?': 'integer' } as const;
const subscription = { oid: 'string', 'source_id?': 'string', 'customer?': { 'oid?': 'string', 'email?': 'string' },
  'plan?': { 'oid?': 'string', 'name?': 'string' }, 'active?': 'boolean', 'started_at?': 'integer', 'canceled_at?': 'integer',
  'quantity?': 'integer' } as const;
const charge = { oid: 'string', 'source_id?': 'string', 'status?': 'string', 'created?': 'integer', 'amount?': 'integer',
  'currency?': 'string', 'customer?': { 'oid?': 'string', 'email?': 'string' } } as const;
const refund = { oid: 'string', 'source_id?': 'string', 'charge_oid?': 'string', 'created?': 'integer', 'amount?': 'integer',
  'customer?': { 'oid?': 'string', 'email?': 'string' } } as const;

export const baremetrics = defineProvider({
  id: 'baremetrics', name: 'Baremetrics', docs: `${ref}/authentication`,
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'api.baremetrics.com',
    help: 'Production, or the sandbox for testing: each has its own API key.' },
  { name: 'apiKey', title: 'API key', secret: true, help: 'Your API key from Settings, API (the sandbox shows its own).' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/v1', host: hosts },
  identify: { request: { path: '/account' }, id: 'account.id', name: 'account.company' },
  operations: {
    // The list every source_id is chosen from (a payment provider's source, or the API's own).
    'sources.list': { docs: `${ref}/sources`, path: '/sources', result: { sources: [{ id: 'string', 'provider?': 'string' }] } },
    'customers.list': { docs: `${ref}/list-customers`, path: '/{source_id}/customers',
      params: { source_id: sourceId, search: { in: 'query', type: 'string', description: 'Matches the oid, email, notes and name.' }, ...page },
      result: { customers: [customer], ...meta } },
    'customers.get': { docs: `${ref}/show-customer`, path: '/{source_id}/customers/{oid}',
      params: { source_id: sourceId, oid }, result: { customer } },
    // Records a customer in Baremetrics, on an API source (a payment provider's source is read-only); it charges no
    // one and sends nothing.
    'customers.create': { docs: `${ref}/create-customer`, method: 'POST', path: '/{source_id}/customers', kind: 'write',
      params: { source_id: sourceId, oid: { in: 'body', type: 'string', required: true, description: 'Your unique id for the customer.' },
        name: { in: 'body', type: 'string' },
        email: { in: 'body', type: 'string', description: 'Baremetrics uses it to look up extra profile information.' },
        notes: { in: 'body', type: 'string' } },
      result: { customer } },
    'subscriptions.list': { docs: `${ref}/list-subscriptions`, path: '/{source_id}/subscriptions',
      params: { source_id: sourceId, customer_oid: { in: 'query', type: 'string' }, ...page },
      result: { subscriptions: [subscription], ...meta } },
    'subscriptions.get': { docs: `${ref}/show-subscription`, path: '/{source_id}/subscriptions/{oid}',
      params: { source_id: sourceId, oid }, result: { subscription } },
    'plans.list': { docs: `${ref}/list-plans`, path: '/{source_id}/plans', params: { source_id: sourceId, ...page },
      result: { plans: [{ oid: 'string', 'source_id?': 'string', 'name?': 'string', 'interval?': 'string',
        'interval_count?': 'integer', 'active?': 'boolean' }], ...meta } },
    'charges.list': { docs: `${ref}/list-charges`, path: '/{source_id}/charges',
      params: { source_id: sourceId, customer_oid: { in: 'query', type: 'string' }, subscription_oid: { in: 'query', type: 'string' }, ...page },
      result: { charges: [charge], ...meta } },
    'charges.get': { docs: `${ref}/show-charge`, path: '/{source_id}/charges/{oid}', params: { source_id: sourceId, oid },
      result: { charge } },
    'refunds.list': { docs: `${ref}/list-refunds`, path: '/{source_id}/refunds', params: { source_id: sourceId, ...page },
      result: { refunds: [refund], ...meta } },
    'refunds.get': { docs: `${ref}/show-refund`, path: '/{source_id}/refunds/{oid}', params: { source_id: sourceId, oid },
      result: refund },
  },
});
