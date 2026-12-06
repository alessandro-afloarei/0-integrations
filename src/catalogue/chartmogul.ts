import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://dev.chartmogul.com/reference';
const customer = { uuid: 'string', 'id?': 'integer', 'external_id?': 'string', 'name?': 'string', 'email?': 'string', 'company?': 'string', 'status?': 'string', 'data_source_uuid?': 'string' } as const;
const customerUuid = { in: 'path', type: 'string', required: true, description: 'The ChartMogul UUID of the customer (cus_…).' } as const;
const perPage = { in: 'query', type: 'integer', description: 'Results a page: 200 at most, and by default.' } as const;
const address = { company: bodyStr, country: { in: 'body', type: 'string', description: 'ISO 3166 alpha-2, e.g. US.' }, state: { in: 'body', type: 'string', description: 'The US state as ISO 3166-2, e.g. US-CA.' }, city: bodyStr, zip: bodyStr } as const;
const contact = { name: { in: 'body', type: 'string', description: 'Deprecated by ChartMogul in favour of a contact\'s name.' }, email: { in: 'body', type: 'string', description: 'Deprecated by ChartMogul in favour of a contact\'s email.' } } as const;
const invoice = { uuid: 'string', 'customer_uuid?': 'string', 'external_id?': 'string', 'date?': 'string', 'due_date?': 'string', 'currency?': 'string', 'status?': 'string', 'collection_method?': 'string' } as const;
export const chartmogul = defineProvider({
  id: 'chartmogul', name: 'ChartMogul', docs: 'https://dev.chartmogul.com/docs/authentication', categories: ['finance'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Under Settings, Your Account, API Keys. A read-only key cannot create or update customers.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://api.chartmogul.com/v1', retry: {} },
  identify: { request: { path: '/account' }, id: 'id', name: 'name' },
  paging: { cursor: { kind: 'cursor', next: 'cursor', more: 'has_more', send: { query: 'cursor' } } },
  operations: {
    'customers.list': { docs: `${ref}/customers/list/`, path: '/customers', paging: 'cursor', records: 'entries', params: { email: { in: 'query', type: 'string', description: 'Customers with this email address.' }, external_id: queryStr, data_source_uuid: queryStr, status: { in: 'query', type: 'string', description: 'A lead status (New_Lead, …) or Active, Past_Due, Cancelled.' }, per_page: perPage }, result: { entries: [customer] } },
    'customers.get': { docs: `${ref}/customers/retrieve/`, path: '/customers/{customer_uuid}', notFound: 'null', params: { customer_uuid: customerUuid }, result: customer },
    'customers.create': { docs: `${ref}/customers/add/`, method: 'POST', path: '/customers', kind: 'write', params: { data_source_uuid: { in: 'body', type: 'string', required: true, description: 'The source the customer is from.' }, external_id: { in: 'body', type: 'string', required: true, description: 'Your own unique id for the customer.' }, ...contact, ...address }, result: customer },
    'invoices.list': { docs: `${ref}/invoices/list/`, path: '/invoices', paging: 'cursor', records: 'invoices', params: { customer_uuid: queryStr, data_source_uuid: queryStr, external_id: queryStr, per_page: perPage }, result: { invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices/retrieve/`, path: '/invoices/{invoice_uuid}', notFound: 'null', params: { invoice_uuid: pathStr }, result: invoice },
    'transactions.get': { docs: `${ref}/transactions/retrieve/`, path: '/transactions/{transaction_uuid}', notFound: 'null', params: { transaction_uuid: pathStr }, result: { uuid: 'string', 'external_id?': 'string', 'type?': 'string', 'date?': 'string', 'result?': 'string', 'amount_in_cents?': 'unknown' } },
    'subscriptions.list': { docs: `${ref}/subscriptions/list/`, path: '/customers/{customer_uuid}/subscriptions', paging: 'cursor', records: 'entries', params: { customer_uuid: customerUuid, per_page: perPage }, result: { entries: [{ uuid: 'string', 'id?': 'integer', 'external_id?': 'string', 'plan?': 'string', 'status?': 'string', 'mrr?': 'number', 'start-date?': 'string', 'end-date?': 'string' }] } },
    'plans.list': { docs: `${ref}/plans/list/`, path: '/plans', paging: 'cursor', records: 'plans', params: { data_source_uuid: queryStr, external_id: queryStr, per_page: perPage }, result: { plans: [{ uuid: 'string', 'name?': 'string', 'external_id?': 'string', 'data_source_uuid?': 'string', 'interval_count?': 'integer', 'interval_unit?': 'string' }] } },
  },
});
