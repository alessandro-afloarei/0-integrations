import { bodyStr, defineProvider, pathStr } from '../catalogue-helpers.js';
const hosts = ['v3.recurly.com', 'v3.eu.recurly.com'] as const;
const accountMini = { 'id?': 'string', 'code?': 'string' } as const;
const account = { id: 'string', 'code?': 'string', 'state?': 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'company?': 'string', 'created_at?': 'string' } as const;
const invoice = { id: 'string', 'number?': 'string', 'state?': 'string', 'type?': 'string', 'account?': accountMini, 'currency?': 'string', 'total?': 'number', 'created_at?': 'string' } as const;
const transaction = { id: 'string', 'type?': 'string', 'status?': 'string', 'account?': accountMini, 'invoice?': { 'id?': 'string', 'number?': 'string' }, 'currency?': 'string', 'amount?': 'number', 'created_at?': 'string' } as const;
const subscription = { id: 'string', 'state?': 'string', 'account?': accountMini, 'plan?': { 'id?': 'string', 'code?': 'string' }, 'currency?': 'string', 'current_period_ends_at?': 'string', 'created_at?': 'string' } as const;
const plan = { id: 'string', code: 'string', name: 'string', 'state?': 'string', 'interval_unit?': 'string', 'interval_length?': 'integer', 'created_at?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 200, 20 by default.' } } as const;
const ref = 'https://recurly.com/developers/api/v2021-02-25/';
// A POST, PUT, PATCH or DELETE takes one, for an hour: https://raw.githubusercontent.com/recurly/recurly-client-node/master/openapi/api.yaml, read 2026-12-31.
const once = { name: 'idempotency-key', max: 255 } as const;
export const recurly = defineProvider({
  id: 'recurly', name: 'Recurly', docs: ref, categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'API host', choices: hosts, default: 'v3.recurly.com', help: 'The API host of your site: v3.recurly.com, or v3.eu.recurly.com.' }, { name: 'apiKey', title: 'Private API key', secret: true, help: 'Your private API key, from Integrations, API Keys, in the Recurly admin.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://{apiHost}', host: hosts, headers: { accept: 'application/vnd.recurly.v2021-02-25' }, retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  errors: { detail: ['error.type', 'type'] },
  identify: { request: { path: '/sites' } },
  webhook: { kind: 'basic', deliveryId: { header: 'recurly-notification-id' } },
  paging: { next: { kind: 'nextUrl', next: 'next', more: 'has_more' } },
  operations: {
    'accounts.list': { docs: `${ref}#operation/list_accounts`, path: '/accounts', paging: 'next', records: 'data', params: { ...limit, email: { in: 'query', type: 'string', description: 'Only accounts with this exact email address.' } }, result: { data: [account] } },
    'accounts.get': { docs: `${ref}#operation/get_account`, path: '/accounts/{account_id}', params: { account_id: { in: 'path', type: 'string', required: true, description: 'The account id, or its code as code-<code>.' } }, result: account },
    'accounts.create': { docs: `${ref}#operation/create_account`, method: 'POST', path: '/accounts', kind: 'write', once, params: { code: { in: 'body', type: 'string', required: true, description: 'Your own unique id for the account; it cannot change.' }, email: bodyStr, first_name: bodyStr, last_name: bodyStr, company: bodyStr }, result: account },
    'invoices.list': { docs: `${ref}#operation/list_invoices`, path: '/invoices', paging: 'next', records: 'data', params: limit, result: { data: [invoice] } },
    'invoices.get': { docs: `${ref}#operation/get_invoice`, path: '/invoices/{invoice_id}', notFound: 'null', params: { invoice_id: { in: 'path', type: 'string', required: true, description: 'The invoice id, or its number as number-<number>.' } }, result: invoice },
    'transactions.list': { docs: `${ref}#operation/list_transactions`, path: '/transactions', paging: 'next', records: 'data', params: limit, result: { data: [transaction] } },
    'transactions.get': { docs: `${ref}#operation/get_transaction`, path: '/transactions/{transaction_id}', notFound: 'null', params: { transaction_id: pathStr }, result: transaction },
    'subscriptions.list': { docs: `${ref}#operation/list_subscriptions`, path: '/subscriptions', paging: 'next', records: 'data', params: limit, result: { data: [subscription] } },
    'subscriptions.get': { docs: `${ref}#operation/get_subscription`, path: '/subscriptions/{subscription_id}', notFound: 'null', params: { subscription_id: pathStr }, result: subscription },
    'plans.list': { docs: `${ref}#operation/list_plans`, path: '/plans', paging: 'next', records: 'data', params: limit, result: { data: [plan] } },
  },
});
