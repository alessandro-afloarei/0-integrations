import { defineProvider } from '../catalogue.js';

/** SimpleTexting API v2, by approval and on a paid plan (https://simpletexting.com/api/): the token as Bearer. The
 * tenant read names only the account's email: a connection has no account id. No page states a rate limit or error.
 * A send spends credits and a contact joining a list can start its autoresponders, which no parameter stops: no send,
 * contact create or update (https://help.simpletexting.com/en/articles/2637970-setting-up-autoresponders). */
const ref = 'https://api-doc.simpletexting.com/#operation';
const size = { size: { in: 'query', type: 'integer', description: 'Results a page: 50 by default, at most 500.' } } as const;
// A contact must have a phone number; it "can also hold … first name, last name, and email address".
const contact = { contactId: 'string', contactPhone: 'string', 'firstName?': 'string', 'lastName?': 'string',
  'email?': 'string', 'subscriptionStatus?': 'string', 'created?': 'string', 'updated?': 'string' } as const;
const campaign = { campaignId: 'string', title: 'string', state: 'string', 'type?': 'string', 'created?': 'string',
  'modified?': 'string', 'started?': 'string', 'finished?': 'string' } as const;

export const simpletexting = defineProvider({
  id: 'simpletexting', name: 'SimpleTexting', docs: 'https://api-doc.simpletexting.com/#section/Authentication',
  categories: ['marketing'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'For your own SimpleTexting account: its API terms bar distributing or sublicensing API access to third parties. Shown under Integrations, API & Webhooks (Developer Tools); older help pages place it under Settings, API, which only account owners and managers open. SimpleTexting\'s API is by approval only and for paid plans (a free account may ask for testing access): an account with no token asks SimpleTexting support for access, with a complete user profile (contact number, time zone, physical address, website), a description of its use case and a written acceptance of SimpleTexting\'s terms, and its compliance team usually reviews it within 1 to 2 business days (https://simpletexting.com/api/). The token is the account\'s one API key: besides these reads it reads the account\'s messages, sends texts and campaigns, which spend the account\'s credits, adds, changes and deletes contacts and lists, uploads and deletes media and manages webhooks. It also signs the account\'s webhooks.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api-app2.simpletexting.com/v2' },
  identify: { request: { path: '/api/tenant' } },
  // `x-hub-signature-256` is `sha256=` and the hex HMAC-SHA256 of the raw body, keyed by the API token; no timestamp
  // is signed, and `reportId` is the idempotency key a retry repeats:
  // https://api-doc.simpletexting.com/#tag/Webhook-Reports
  webhook: { kind: 'hmac', header: 'x-hub-signature-256', prefix: 'sha256=', deliveryId: { body: ['reportId'] } },
  // Pages count from 0, and `totalPages` is "the number of elements divided by the page size".
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'content', zeroBased: true, total: { pages: 'totalPages' } } },
  operations: {
    'contactLists.list': { docs: `${ref}/getLists`, path: '/api/contact-lists', paging: 'page', records: 'content', params: size,
      result: { content: [{ listId: 'string', 'name?': 'string', 'description?': 'string', 'totalContactsCount?': 'integer',
        'activeContactsCount?': 'integer', 'created?': 'string', 'updated?': 'string' }] } },
    // Returns personal data: each contact's phone number, name and email.
    'contacts.list': { docs: `${ref}/getContacts`, path: '/api/contacts', paging: 'page', records: 'content', params: size,
      result: { content: [contact] } },
    // Returns personal data, as the list does.
    'contacts.get': { docs: `${ref}/getContact`, path: '/api/contacts/{contactIdOrNumber}',
      params: { contactIdOrNumber: { in: 'path', type: 'string', required: true,
        description: 'The contact\'s phone number (preferred) or its id in hexadecimal.' } }, result: contact },
    'campaigns.list': { docs: `${ref}/getCampaigns`, path: '/api/campaigns', paging: 'page', records: 'content',
      params: { ...size, type: { in: 'query', type: 'string', enum: ['ALL', 'IMMEDIATELY', 'SCHEDULED', 'RECURRING', 'RECURRING_SCHEDULED'],
        description: 'Without it, only immediate campaigns are listed; ALL lists every type.' } },
      result: { content: [campaign] } },
    'campaigns.get': { docs: `${ref}/getCampaign`, path: '/api/campaigns/{campaignId}',
      params: { campaignId: { in: 'path', type: 'string', required: true, description: 'The campaign\'s id in hexadecimal.' } },
      result: campaign },
  },
});
