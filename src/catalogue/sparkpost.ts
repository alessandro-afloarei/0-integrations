import { defineProvider } from '../catalogue.js';

/** SparkPost (now part of Bird, whose site sparkpost.com redirects to; no end of service is stated): an API key, bare
 * in `authorization`; no OAuth 2. A 429 asks to wait 1 to 5 seconds: https://developers.sparkpost.com/api/. Messages
 * are listed only as events, and a transmission's read is deprecated. A send emails each listed recipient and counts
 * toward the plan's sending limits: https://developers.sparkpost.com/api/transmissions/ */
const hosts = ['api.sparkpost.com', 'api.eu.sparkpost.com'] as const;
const ref = 'https://developers.sparkpost.com/api';

export const sparkpost = defineProvider({
  id: 'sparkpost', name: 'SparkPost', docs: `${ref}/`,
  categories: ['mail'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'api.sparkpost.com',
    help: 'api.sparkpost.com for a SparkPost account, api.eu.sparkpost.com for a SparkPost EU account: an account of one cannot be used in the other. An Enterprise account with its own endpoint cannot connect.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An API key from the API Keys page of your SparkPost or SparkPost EU account, given only the permissions this connection uses: reading the account and its sending domains, and sending transmissions. A key with more permissions can also do all they allow. Every email sent counts toward the plan\'s daily and monthly sending limits.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://{apiHost}/api/v1', host: hosts, retry: { defaultWaitMs: 5_000 } },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/account' }, id: 'results.customer_id', name: 'results.company_name' },
  // Nothing is signed: the app sets `auth_type: basic` with a user and password on the webhook and passes
  // `user:password` as the secret. A batch's X-MessageSystems-Batch-ID detects a duplicate batch:
  // https://developers.sparkpost.com/api/webhooks/
  webhook: { kind: 'basic', deliveryId: { header: 'x-messagesystems-batch-id' } },
  operations: {
    'sendingDomains.list': { docs: `${ref}/sending-domains/`, path: '/sending-domains',
      params: { ownership_verified: { in: 'query', type: 'boolean' } },
      result: { results: [{ domain: 'string', 'tracking_domain?': 'string', 'status?': { 'ownership_verified?': 'boolean',
        'dkim_status?': 'string', 'cname_status?': 'string', 'compliance_status?': 'string' }, 'shared_with_subaccounts?': 'boolean',
      'subaccount_id?': 'integer', 'is_default_bounce_domain?': 'boolean', 'creation_time?': 'string' }] } },
    // Sends the email to each recipient listed (not a stored recipient list): it emails them and counts toward the
    // plan's limits.
    'transmissions.create': { docs: `${ref}/transmissions/`, method: 'POST', path: '/transmissions', kind: 'write',
      params: { recipients: { in: 'body', type: [{ address: { email: 'string', 'name?': 'string' } }], required: true,
        description: 'Each recipient\'s address, and its name.' },
      content: { in: 'body', required: true, type: { from: 'string', subject: 'string', 'text?': 'string', 'html?': 'string' },
        description: 'Inline content: `from` an address of a verified sending domain, and a text or an HTML body.' },
      'idempotency-key': { in: 'header', type: 'string',
        description: 'Letters, digits, `.`, `_` and `-`, 1 to 255: within 24 hours a repeat with the same body answers as the first did.' } },
      anyOf: [['content.text'], ['content.html']],
      result: { results: { id: 'string', 'total_accepted_recipients?': 'integer', 'total_rejected_recipients?': 'integer' } } },
  },
});
