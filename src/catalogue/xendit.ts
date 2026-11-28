import { defineProvider } from '../catalogue.js';

/** Xendit: a secret API key as the Basic user with an empty password; the key decides test or live mode
 * (https://docs.xendit.co/docs/api-keys). A 429 waits `Rate-Limit-Reset`, the seconds left in its minute window
 * (https://docs.xendit.co/apidocs/rate-limits). Webhooks carry the dashboard's verification token in `x-callback-token`
 * (https://docs.xendit.co/docs/handling-webhooks). */
const customer = { id: 'string', 'reference_id?': 'string', 'type?': 'string', 'email?': 'string',
  'individual_detail?': { 'given_names?': 'string', 'surname?': 'string' }, 'business_detail?': { 'business_name?': 'string' },
  'created?': 'string', 'updated?': 'string' } as const;
const transaction = { id: 'string', 'type?': 'string', 'status?': 'string', 'reference_id?': 'string', 'currency?': 'string',
  'amount?': 'number', 'created?': 'string', 'updated?': 'string' } as const;
const contact = {
  individual_detail: { in: 'body', type: { given_names: 'string', 'surname?': 'string' },
    description: 'Required when type is INDIVIDUAL.' },
  business_detail: { in: 'body', type: { business_name: 'string', 'trading_name?': 'string' },
    description: 'Required when type is BUSINESS.' },
  email: { in: 'body', type: 'string' },
  mobile_number: { in: 'body', type: 'string', description: 'E.164 or a local format.' },
  phone_number: { in: 'body', type: 'string', description: 'E.164 or a local format.' },
  description: { in: 'body', type: 'string' } } as const;
const ref = 'https://docs.xendit.co/apidocs';

export const xendit = defineProvider({
  id: 'xendit', name: 'Xendit', docs: `${ref}/quick-setup`,
  categories: ['finance'],
  fields: [{ name: 'secretKey', title: 'Secret API key', secret: true,
    help: 'A secret key from Settings, then API Keys, in test or live mode, with the Transaction Read permission, which sign-in reads, and Write where your calls create or update customers.' }],
  auth: [{ kind: 'key', send: { basic: ['{secretKey}', ''] } }],
  http: { baseUrl: 'https://api.xendit.co', retry: { wait: { header: 'rate-limit-reset', unit: 's' } } },
  errors: { detail: 'error_code' },
  identify: { request: { path: '/transactions', query: { limit: '1' } } },
  webhook: { kind: 'token', header: 'x-callback-token' },
  paging: { transactions: { kind: 'last', next: 'id', send: { query: 'after_id' }, list: 'data', more: 'has_more' } },
  operations: {
    'customers.search': { docs: `${ref}/get-customers-list`, path: '/customers',
      params: { reference_id: { in: 'query', type: 'string', required: true, description: 'Your identifier for the customer.' } },
      result: { data: [customer] } },
    'customers.get': { docs: `${ref}/get-customer-id`, path: '/customers/{customer_id}',
      params: { customer_id: { in: 'path', type: 'string', required: true } }, result: customer },
    // Creates a customer record for later payments: it charges nothing and sends nothing.
    'customers.create': { docs: `${ref}/create-customer-request`, method: 'POST', path: '/customers', kind: 'write',
      params: { reference_id: { in: 'body', type: 'string', required: true, description: 'Your identifier for the customer.' },
        type: { in: 'body', type: 'string', required: true, enum: ['INDIVIDUAL', 'BUSINESS'] }, ...contact },
      result: customer },
    // Changes only the fields sent; a field sent replaces that whole item (an object or a list). It charges nothing.
    'customers.update': { docs: `${ref}/update-customer`, method: 'PATCH', path: '/customers/{customer_id}', kind: 'write',
      params: { customer_id: { in: 'path', type: 'string', required: true }, ...contact }, result: customer },
    'transactions.list': { docs: `${ref}/list-transactions`, path: '/transactions', paging: 'transactions', records: 'data',
      params: { types: { in: 'query', type: 'string', description: 'PAYMENT, REFUND, DISBURSEMENT and more.' },
        statuses: { in: 'query', type: 'string', enum: ['PENDING', 'SUCCESS', 'FAILED', 'VOIDED', 'REVERSED'] },
        reference_id: { in: 'query', type: 'string', description: 'An exact match, case sensitive.' },
        currency: { in: 'query', type: 'string' },
        'created[gte]': { in: 'query', type: 'string' }, 'created[lte]': { in: 'query', type: 'string' },
        limit: { in: 'query', type: 'number', description: '10 by default.' } },
      result: { data: [transaction] } },
    'transactions.get': { docs: `${ref}/get-transaction`, path: '/transactions/{transaction_id}',
      params: { transaction_id: { in: 'path', type: 'string', required: true } }, result: transaction },
  },
});
