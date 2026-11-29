import { defineProvider } from '../catalogue.js';

/** ChargeOver REST API v3: Basic on the instance's host; lists page by `offset` from 0, and a 429 past 250 requests a
 * minute waits it out: https://developer.chargeover.com/docs/api-information/querying/paging/
 * https://developer.chargeover.com/docs/api-information/rate-limits/. Webhooks carry a shared token, X-ChargeOver-Key:
 * https://developer.chargeover.com/docs/webhooks-bottom/best-practices/verifying-and-validating-webhooks/ */
const customer = { customer_id: 'integer', 'company?': 'string', 'superuser_name?': 'string', 'superuser_email?': 'string',
  'external_key?': 'string', 'customer_status_state?': 'string', 'write_datetime?': 'string', 'mod_datetime?': 'string' } as const;
const invoice = { invoice_id: 'integer', 'customer_id?': 'integer', 'package_id?': 'integer', 'date?': 'string', 'due_date?': 'string',
  'total?': 'number', 'balance?': 'number', 'invoice_status_state?': 'string' } as const;
const transaction = { transaction_id: 'integer', 'customer_id?': 'integer', 'transaction_type?': 'string', 'amount?': 'number',
  'currency_iso4217?': 'string', 'transaction_date?': 'string', 'transaction_status_state?': 'string' } as const;
const subscription = { package_id: 'integer', 'customer_id?': 'integer', 'nickname?': 'string', 'package_status_state?': 'string',
  'currency_iso4217?': 'string', 'next_invoice_datetime?': 'string', 'start_datetime?': 'string', 'write_datetime?': 'string' } as const;
const item = { item_id: 'integer', 'name?': 'string', 'item_type?': 'string', 'description?': 'string', 'accounting_sku?': 'string',
  'write_datetime?': 'string', 'mod_datetime?': 'string' } as const;
const query = { where: { in: 'query', type: 'string', description: 'Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test.' },
  limit: { in: 'query', type: 'integer', description: '10 by default, at most 500.' } } as const;
const ref = 'https://developer.chargeover.com/docs/api';

export const chargeover = defineProvider({
  id: 'chargeover', name: 'ChargeOver', docs: 'https://developer.chargeover.com/docs/api-information/authentication/curl/',
  categories: ['finance'],
  fields: [{ name: 'instance', title: 'Instance name', help: 'Your ChargeOver instance, the part before .chargeover.com.' },
  { name: 'username', title: 'API username' },
  { name: 'password', title: 'API password', secret: true, help: 'The password of your REST API credentials.' }],
  auth: [{ kind: 'key', send: { basic: ['{username}', '{password}'] } }],
  http: { baseUrl: 'https://{instance}.chargeover.com/api/v3', host: '*.chargeover.com', retry: { defaultWaitMs: 60_000 } },
  // No endpoint names the instance: a list of one customer checks the credentials.
  identify: { request: { path: '/customer', query: { limit: '1' } } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'response' } },
  webhook: { kind: 'token', header: 'x-chargeover-key' },
  operations: {
    'customers.list': { docs: `${ref}/query-for-customers`, path: '/customer', paging: 'offset', records: 'response',
      params: query, result: { response: [customer] } },
    'customers.get': { docs: `${ref}/get-a-specific-customer`, path: '/customer/{customer_id}', notFound: 'null',
      params: { customer_id: { in: 'path', type: 'integer', required: true } }, result: { response: customer } },
    // Creates a customer with contact and billing address fields alone: no payment method is sent, nothing is charged.
    // An instance's own custom automation on "Customer is created" can email the new customer; the create takes no
    // parameter that stops it: https://help.chargeover.com/docs/add-ons/custom-events/
    'customers.create': { docs: `${ref}/create-a-customer`, method: 'POST', path: '/customer', kind: 'write',
      params: { company: { in: 'body', type: 'string', required: true }, external_key: { in: 'body', type: 'string' },
        superuser_name: { in: 'body', type: 'string' }, superuser_first_name: { in: 'body', type: 'string' },
        superuser_last_name: { in: 'body', type: 'string' },
        superuser_email: { in: 'body', type: 'string', description: 'Main contact e-mail address. Where the instance has a custom automation on "Customer is created" that sends an email (it can "send a new customer your link to the customer portal"), this create triggers it.' },
        superuser_phone: { in: 'body', type: 'string' }, bill_addr1: { in: 'body', type: 'string' },
        bill_addr2: { in: 'body', type: 'string' }, bill_city: { in: 'body', type: 'string' }, bill_state: { in: 'body', type: 'string' },
        bill_postcode: { in: 'body', type: 'string' }, bill_country: { in: 'body', type: 'string' } },
      result: { response: { id: 'integer' } } },
    'invoices.list': { docs: `${ref}/query-for-invoices`, path: '/invoice', paging: 'offset', records: 'response', params: query,
      result: { response: [invoice] } },
    'invoices.get': { docs: `${ref}/get-a-specific-invoice`, path: '/invoice/{invoice_id}', notFound: 'null',
      params: { invoice_id: { in: 'path', type: 'integer', required: true } }, result: { response: invoice } },
    'transactions.list': { docs: `${ref}/query-for-transactions`, path: '/transaction', paging: 'offset', records: 'response',
      params: query, result: { response: [transaction] } },
    'transactions.get': { docs: `${ref}/get-a-specific-transaction`, path: '/transaction/{transaction_id}', notFound: 'null',
      params: { transaction_id: { in: 'path', type: 'integer', required: true } }, result: { response: transaction } },
    'subscriptions.list': { docs: `${ref}/querying-for-subscriptions`, path: '/package', paging: 'offset', records: 'response',
      params: query, result: { response: [subscription] } },
    'subscriptions.get': { docs: `${ref}/get-a-specific-subscription`, path: '/package/{package_id}',
      params: { package_id: { in: 'path', type: 'integer', required: true } }, result: { response: subscription } },
    'items.list': { docs: `${ref}/querying-for-items`, path: '/item', paging: 'offset', records: 'response', params: query,
      result: { response: [item] } },
  },
});
