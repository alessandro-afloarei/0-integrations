import { defineProvider } from '../catalogue.js';

/** Mailgun: an account API key by HTTP Basic, user `api`; no OAuth 2. A connection has no account id: its sign-in
 * checks the key on the domains list. Messages are listed only as events. Regions, a 429's reset, a send's 420:
 * https://documentation.mailgun.com/docs/mailgun/api-reference/api-overview. A send emails its recipients; each is
 * charged, in test mode too: https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/test-mode */
const hosts = ['api.mailgun.net', 'api.eu.mailgun.net', 'api.au.mailgun.net'] as const;
const domain = { domain_name: { in: 'path', type: 'string', required: true, description: 'A sending domain of the region.' } } as const;
const ref = 'https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun';

export const mailgun = defineProvider({
  id: 'mailgun', name: 'Mailgun', docs: 'https://documentation.mailgun.com/docs/mailgun/api-reference/mg-auth',
  categories: ['mail'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'api.mailgun.net',
    help: 'The region your sending domains were created in: api.mailgun.net (US), api.eu.mailgun.net (EU) or api.au.mailgun.net (AU, contract only). Domains, messages and events stay in their region; API keys are shared across regions, except AU.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'An account API key, from Account Settings, then API Keys (shown once). On Enterprise and certain Business plans, make it with the Developer role: it reads and writes domains, messages, webhooks, logs, tags, metrics, suppressions, routes, mailing lists, templates, IPs, IP pools, subaccounts, validations, secure tracking, the IP allowlist and account management (account settings and the webhook signing key), reads the custom message limit, and lists SMTP credential metadata and API keys. Otherwise an account key has complete access to your account. A message sent to a mailing list\'s address goes to each of its members. Every message sent is charged, test mode included.' }],
  auth: [{ kind: 'key', send: { basic: ['api', '{apiKey}'] } }],
  http: { baseUrl: 'https://{apiHost}', host: hosts,
    retry: { onlyStated: true, wait: { header: 'x-ratelimit-reset', unit: 'epochMs' } } },
  errors: { rules: [{ when: { status: 420 }, code: 'rate_limited' }] },
  identify: { request: { path: '/v4/domains', query: { limit: '1' } } },
  paging: { domains: { kind: 'offset', send: { query: 'skip' }, list: 'items', total: { entries: 'total_count' } } },
  operations: {
    'domains.list': { docs: `${ref}/domains/get-v4-domains`, path: '/v4/domains', paging: 'domains', records: 'items',
      params: { limit: { in: 'query', type: 'integer', description: '100 by default, at most 1000.' },
        state: { in: 'query', type: 'string', enum: ['active', 'unverified', 'disabled'] } },
      result: { total_count: 'integer', items: [{ id: 'string', name: 'string', 'state?': 'string', 'type?': 'string',
        'is_disabled?': 'boolean', 'created_at?': 'string', 'subaccount_id?': 'string' }] } },
    // Lists a domain's events, one page: the storage key `messages.get` reads is an event's `storage.key`. Its next
    // page is `paging.next`, a link the walk does not follow: no page says how the list ends.
    'events.list': { docs: `${ref}/events/get-v3-domain_name-events`, path: '/v3/{domain_name}/events',
      params: { ...domain, begin: { in: 'query', type: 'string', description: 'The start of the time range, in epoch seconds.' },
        end: { in: 'query', type: 'string', description: 'The end of the time range, in epoch seconds.' },
        ascending: { in: 'query', type: 'string', enum: ['yes', 'no'], description: 'The time order; needed when `end` is left out.' },
        limit: { in: 'query', type: 'integer', description: 'At most 300.' }, event: { in: 'query', type: 'string' },
        'message-id': { in: 'query', type: 'string', description: 'The id a send answered.' } },
      anyOf: [['end'], ['ascending']],
      result: { items: [{ id: 'string', 'event?': 'string', 'timestamp?': 'number', 'severity?': 'string',
        'message?': { 'headers?': { 'message-id?': 'string', 'from?': 'string', 'to?': 'string', 'subject?': 'string' } },
        'storage?': { 'key?': 'string' }, 'envelope?': { 'targets?': 'string' } }], 'paging?': { 'next?': 'string' } } },
    'messages.get': { docs: `${ref}/messages/get-v3-domains--domain-name--messages--storage-key-`, notFound: 'null',
      path: '/v3/domains/{domain_name}/messages/{storage_key}',
      params: { ...domain, storage_key: { in: 'path', type: 'string', required: true,
        description: "An event's storage key, kept for the domain's message retention." } },
      result: { 'Message-Id': 'string', 'From?': 'string', 'To?': 'string', 'Subject?': 'string', 'sender?': 'string',
        'recipients?': 'string', 'body-plain?': 'unknown', 'body-html?': 'unknown' } },
    // Sends the message to every recipient: it emails them and is charged. A mailing list's address as a recipient
    // sends a copy to each of its members:
    // https://documentation.mailgun.com/docs/mailgun/user-manual/sending-messages/mailing-lists
    'messages.create': { docs: `${ref}/messages/post-v3--domain-name--messages`, method: 'POST', path: '/v3/{domain_name}/messages',
      kind: 'write', multipart: true,
      params: { ...domain, from: { in: 'form', type: 'string', required: true, description: 'An address of the domain, or "Name <address>".' },
        to: { in: 'form', type: 'string', required: true, description: 'One recipient, or several separated by commas; a mailing list\'s address reaches each of its members.' },
        cc: { in: 'form', type: 'string' }, bcc: { in: 'form', type: 'string' },
        subject: { in: 'form', type: 'string', required: true }, text: { in: 'form', type: 'string' }, html: { in: 'form', type: 'string' } },
      anyOf: [['text'], ['html']], result: { id: 'string', message: 'string' } },
  },
});
