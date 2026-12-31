import { defineProvider, queryBool } from '../catalogue-helpers.js';
const hosts = ['api.sparkpost.com', 'api.eu.sparkpost.com'] as const;
const ref = 'https://developers.sparkpost.com/api';
export const sparkpost = defineProvider({
  id: 'sparkpost', name: 'SparkPost', docs: `${ref}/`, categories: ['mail'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'api.sparkpost.com', help: 'api.sparkpost.com for a SparkPost account, api.eu.sparkpost.com for a SparkPost EU account: an account of one cannot be used in the other. An Enterprise account with its own endpoint cannot connect.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'An API key from the API Keys page of your SparkPost or SparkPost EU account, given only the permissions this connection uses: reading the account and its sending domains, and sending transmissions. A key with more permissions can also do all they allow. Every email sent counts toward the plan\'s daily and monthly sending limits.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://{apiHost}/api/v1', host: hosts, retry: { defaultWaitMs: 5000 } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/account' }, id: 'results.customer_id', name: 'results.company_name' },
  webhook: { kind: 'basic', deliveryId: { header: 'x-messagesystems-batch-id' } },
  operations: {
    'sendingDomains.list': { docs: `${ref}/sending-domains/`, path: '/sending-domains', params: { ownership_verified: queryBool }, result: { results: [{ domain: 'string', 'tracking_domain?': 'string', 'status?': { 'ownership_verified?': 'boolean', 'dkim_status?': 'string', 'cname_status?': 'string', 'compliance_status?': 'string' }, 'shared_with_subaccounts?': 'boolean', 'subaccount_id?': 'integer', 'is_default_bounce_domain?': 'boolean', 'creation_time?': 'string' }] } },
    'transmissions.create': { docs: `${ref}/transmissions/`, method: 'POST', path: '/transmissions', kind: 'write', once: { name: 'idempotency-key', max: 255 }, params: { recipients: { in: 'body', type: [{ address: { email: 'string', 'name?': 'string' } }], required: true, description: 'Each recipient\'s address, and its name.' }, content: { in: 'body', required: true, type: { from: 'string', subject: 'string', 'text?': 'string', 'html?': 'string' }, description: 'Inline content: `from` an address of a verified sending domain, and a text or an HTML body.' }, 'idempotency-key': { in: 'header', type: 'string', description: 'Letters, digits, `.`, `_` and `-`, 1 to 255: within 24 hours a repeat with the same body answers as the first did.' } }, anyOf: [['content.text'], ['content.html']], result: { results: { id: 'string', 'total_accepted_recipients?': 'integer', 'total_rejected_recipients?': 'integer' } } },
  },
});
