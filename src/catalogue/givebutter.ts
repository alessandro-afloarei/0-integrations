import { defineProvider } from '../catalogue.js';

/** Givebutter: an API key as a bearer token; a 429 past 500 requests a minute names its wait in `Retry-After`
 * (https://docs.givebutter.com/api-reference/rate-limits). Lists page from 1, each walk ending at `meta.last_page`
 * (https://docs.givebutter.com/api-reference/pagination). Its OpenAPI, https://givebutter.com/docs/api.json, types a
 * contact's id as a string and its path parameter as an integer, so the id is read as it comes. */
const contact = { id: 'unknown', 'type?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'company_name?': 'string',
  'primary_email?': 'string', 'primary_phone?': 'string', 'created_at?': 'string' } as const;
const transaction = { id: 'string', 'contact_id?': 'string', 'campaign_id?': 'string', 'status?': 'string', 'amount?': 'number',
  'currency?': 'string', 'transacted_at?': 'string', 'created_at?': 'string' } as const;
const plan = { id: 'string', 'contact_id?': 'string', 'frequency?': 'string', 'status?': 'string', 'amount?': 'string',
  'start_at?': 'string', 'next_bill_date?': 'string', 'created_at?': 'string' } as const;
const payout = { id: 'string', 'campaign_id?': 'string', 'status?': 'string', 'amount?': 'number', 'payout?': 'number',
  'currency?': 'string', 'paid_at?': 'string', 'created_at?': 'string' } as const;
const field = { in: 'body', type: 'string', description: 'At most 255 characters.' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default; more than 100 is an error.' } } as const;
const ref = 'https://docs.givebutter.com/api-reference';

export const givebutter = defineProvider({
  id: 'givebutter', name: 'Givebutter', docs: `${ref}/authentication`,
  categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'Under Settings, then Integrations, then API Keys; it is shown once. Sign-in reads your campaigns with it.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.givebutter.com/v1', retry: {} },
  identify: { request: { path: '/campaigns' } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.last_page' } } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/list-all-contacts`, path: '/contacts', paging: 'page', records: 'data',
      params: { email: { in: 'query', type: 'string' }, type: { in: 'query', type: 'string', enum: ['individual', 'company'] }, ...perPage },
      result: { data: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/get-a-contact`, path: '/contacts/{contact}',
      params: { contact: { in: 'path', type: 'integer', required: true } }, result: contact },
    // Givebutter first looks for a contact matching on email and phone, and matches the request to it instead of making
    // a new one. It records contact and address fields only: it charges nothing and sends nothing.
    'contacts.create': { docs: `${ref}/contacts/create-a-contact`, method: 'POST', path: '/contacts', kind: 'write',
      params: { first_name: field, last_name: field, company_name: field, primary_email: { in: 'body', type: 'string' },
        primary_phone: { in: 'body', type: 'string' }, type: { in: 'body', type: 'string', enum: ['individual', 'company'] },
        address_1: field, address_2: field, city: field, state: field, zipcode: field, country: { in: 'body', type: 'string' } },
      result: contact },
    'transactions.list': { docs: `${ref}/transactions/list-all-transactions`, path: '/transactions', paging: 'page', records: 'data',
      params: { transactedAfter: { in: 'query', type: 'string', description: 'An ISO 8601 date and time.' },
        transactedBefore: { in: 'query', type: 'string', description: 'An ISO 8601 date and time.' }, ...perPage },
      result: { data: [transaction] } },
    'transactions.get': { docs: `${ref}/transactions/get-a-transaction`, path: '/transactions/{transaction}',
      params: { transaction: { in: 'path', type: 'string', required: true } }, result: transaction },
    'plans.list': { docs: `${ref}/recurring-plans/list-all-recurring-plans`, path: '/plans', paging: 'page', records: 'data',
      params: perPage, result: { data: [plan] } },
    'plans.get': { docs: `${ref}/recurring-plans/get-a-recurring-plan`, path: '/plans/{plan}',
      params: { plan: { in: 'path', type: 'string', required: true } }, result: plan },
    'payouts.list': { docs: `${ref}/payouts/list-all-payouts`, path: '/payouts', paging: 'page', records: 'data',
      params: perPage, result: { data: [payout] } },
    'payouts.get': { docs: `${ref}/payouts/get-a-payout`, path: '/payouts/{payout}',
      params: { payout: { in: 'path', type: 'string', required: true } }, result: payout },
  },
});
