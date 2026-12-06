import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathInt } from '../catalogue-helpers.js';
const customer = { customer_id: 'integer', 'company?': 'string', 'superuser_name?': 'string', 'superuser_email?': 'string', 'external_key?': 'string', 'customer_status_state?': 'string', 'write_datetime?': 'string', 'mod_datetime?': 'string' } as const;
const invoice = { invoice_id: 'integer', 'customer_id?': 'integer', 'package_id?': 'integer', 'date?': 'string', 'due_date?': 'string', 'total?': 'number', 'balance?': 'number', 'invoice_status_state?': 'string' } as const;
const transaction = { transaction_id: 'integer', 'customer_id?': 'integer', 'transaction_type?': 'string', 'amount?': 'number', 'currency_iso4217?': 'string', 'transaction_date?': 'string', 'transaction_status_state?': 'string' } as const;
const subscription = { package_id: 'integer', 'customer_id?': 'integer', 'nickname?': 'string', 'package_status_state?': 'string', 'currency_iso4217?': 'string', 'next_invoice_datetime?': 'string', 'start_datetime?': 'string', 'write_datetime?': 'string' } as const;
const item = { item_id: 'integer', 'name?': 'string', 'item_type?': 'string', 'description?': 'string', 'accounting_sku?': 'string', 'write_datetime?': 'string', 'mod_datetime?': 'string' } as const;
const query = { where: { in: 'query', type: 'string', description: 'Filters as field:OPERATOR:value, such as superuser_email:EQUALS:a@b.test.' }, limit: { in: 'query', type: 'integer', description: '10 by default, at most 500.' } } as const;
const ref = 'https://developer.chargeover.com/docs/api';
export const chargeover = defineProvider({
  id: 'chargeover', name: 'ChargeOver', docs: 'https://developer.chargeover.com/docs/api-information/authentication/curl/', categories: ['finance'],
  fields: [{ name: 'instance', title: 'Instance name', help: 'Your ChargeOver instance, the part before .chargeover.com.' }, { name: 'username', title: 'API username' }, { name: 'password', title: 'API password', secret: true, help: 'The password of your REST API credentials.' }],
  auth: [{ kind: 'key', send: { basic: ['{username}', '{password}'] } }],
  http: { baseUrl: 'https://{instance}.chargeover.com/api/v3', host: '*.chargeover.com', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/customer', query: { limit: '1' } } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'response' } },
  webhook: { kind: 'token', header: 'x-chargeover-key' },
  operations: {
    'customers.list': { docs: `${ref}/query-for-customers`, path: '/customer', paging: 'offset', records: 'response', params: query, result: { response: [customer] } },
    'customers.get': { docs: `${ref}/get-a-specific-customer`, path: '/customer/{customer_id}', notFound: 'null', params: { customer_id: pathInt }, result: { response: customer } },
    'customers.create': { docs: `${ref}/create-a-customer`, method: 'POST', path: '/customer', kind: 'write', params: { company: bodyReq, external_key: bodyStr, superuser_name: bodyStr, superuser_first_name: bodyStr, superuser_last_name: bodyStr, superuser_email: { in: 'body', type: 'string', description: 'Main contact e-mail address. Where the instance has a custom automation on "Customer is created" that sends an email (it can "send a new customer your link to the customer portal"), this create triggers it.' }, superuser_phone: bodyStr, bill_addr1: bodyStr, bill_addr2: bodyStr, bill_city: bodyStr, bill_state: bodyStr, bill_postcode: bodyStr, bill_country: bodyStr }, result: { response: { id: 'integer' } } },
    'invoices.list': { docs: `${ref}/query-for-invoices`, path: '/invoice', paging: 'offset', records: 'response', params: query, result: { response: [invoice] } },
    'invoices.get': { docs: `${ref}/get-a-specific-invoice`, path: '/invoice/{invoice_id}', notFound: 'null', params: { invoice_id: pathInt }, result: { response: invoice } },
    'transactions.list': { docs: `${ref}/query-for-transactions`, path: '/transaction', paging: 'offset', records: 'response', params: query, result: { response: [transaction] } },
    'transactions.get': { docs: `${ref}/get-a-specific-transaction`, path: '/transaction/{transaction_id}', notFound: 'null', params: { transaction_id: pathInt }, result: { response: transaction } },
    'subscriptions.list': { docs: `${ref}/querying-for-subscriptions`, path: '/package', paging: 'offset', records: 'response', params: query, result: { response: [subscription] } },
    'subscriptions.get': { docs: `${ref}/get-a-specific-subscription`, path: '/package/{package_id}', params: { package_id: pathInt }, result: { response: subscription } },
    'items.list': { docs: `${ref}/querying-for-items`, path: '/item', paging: 'offset', records: 'response', params: query, result: { response: [item] } },
  },
});
