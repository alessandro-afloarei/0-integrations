import { defineProvider } from '../catalogue.js';

/** Keap: a key for your own account. Lists are one page (no page ties `next_page_token` to `page_token`) and ask a
 * filter or a paging window: https://developer.keap.com/docs/resources/api-best-practices; limits per key, retried but
 * not past the day's quota: https://developer.keap.com/docs/resources/rate-limits. No page says whether a contact
 * create starts an automation. REST Hooks are unsigned: not declared. Keap's terms answer a bot check. */
const contact = { id: 'string', 'given_name?': 'string', 'family_name?': 'string',
  'email_addresses?': [{ 'email?': 'string', 'field?': 'string' }], 'company?': { 'id?': 'string', 'company_name?': 'string' },
  'owner_id?': 'string', 'create_time?': 'string', 'update_time?': 'string' } as const;
const windowed = { anyOf: [['filter'], ['page_size'], ['page_token']] } as const;
const list = (fields: string) => ({
  filter: { in: 'query', type: 'string', description: `A filter such as ${fields}; see the page for every field.` },
  page_size: { in: 'query', type: 'integer', description: 'Items per page, from 0 to 1000.' },
  page_token: { in: 'query', type: 'string', description: 'Page token.' },
  order_by: { in: 'query', type: 'string', description: 'A field and a direction (`asc` or `desc`); see the page for each list\'s fields.' } }) as const;
const ref = 'https://developer.keap.com/docs/api/keap';

export const keap = defineProvider({
  id: 'keap', name: 'Keap', docs: 'https://developer.keap.com/docs/resources/personal-access-tokens',
  categories: ['crm'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Keap account: an app that calls the API for other Keap users uses Keap's OAuth 2.0, which needs an approved developer app and which this connection does not offer. In Keap, open API Settings and add a key, and copy it at once: it is shown in full only once. Use a Personal Access Token, which acts as the user who made it, with that user's visibility and edit permissions; a Service Account Key, which only admins can make, grants admin-level access to all stored data, so use it only when a token's scope is not enough. Either key works against every Keap API endpoint, so it can also email contacts, charge a saved payment method against an order, add contacts to automation sequences and delete records, as far as its user may; this connection only reads contacts, companies and opportunities and creates contacts. A key reaches its one Keap application, at 10 queries a second, 240 a minute and 30,000 a day." }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.infusionsoft.com/crm/rest/v2', minIntervalMs: 250,
    // The day's quota resets at 00:00 UTC: a 429 once it is spent is not retried.
    retry: { unless: [{ status: 429, header: 'x-keap-product-quota-available', equals: '0' }] } },
  // The tenant the key's user belongs to: https://developer.keap.com/docs/api/keap/get-user-info
  identify: { request: { path: '/oauth/connect/userinfo' }, id: 'tenant_id', name: 'email' },
  operations: {
    'contacts.list': { docs: `${ref}/list-contacts`, path: '/contacts', ...windowed,
      params: list('`email==john*` or `given_name==Mar*`'), result: { 'contacts?': [contact], 'next_page_token?': 'string' } },
    'contacts.get': { docs: `${ref}/get-contact`, path: '/contacts/{contact_id}', notFound: 'null',
      params: { contact_id: { in: 'path', type: 'string', required: true } }, result: contact },
    // Creates a new contact (never an existing one: no duplicate check is sent); it sends no opt-in for its emails.
    'contacts.create': { docs: `${ref}/create-contact`, method: 'POST', path: '/contacts', kind: 'write',
      anyOf: [['email_addresses'], ['phone_numbers']],
      params: { given_name: { in: 'body', type: 'string' }, family_name: { in: 'body', type: 'string' },
        job_title: { in: 'body', type: 'string' },
        email_addresses: { in: 'body', type: [{ 'email?': 'string', 'field?': 'string' }],
          description: '`field` is EMAIL1, EMAIL2 or EMAIL3.' },
        phone_numbers: { in: 'body', type: [{ 'number?': 'string', 'type?': 'string', 'field?': 'string' }],
          description: '`field` is PHONE1 to PHONE5.' },
        company: { in: 'body', type: { 'id?': 'string' }, description: "The company's id." } },
      result: contact },
    'companies.list': { docs: `${ref}/list-companies`, path: '/companies', ...windowed,
      params: list('`company_name==Company` or `name==smith*`'),
      result: { 'companies?': [{ id: 'string', 'company_name?': 'string', 'website?': 'string', 'owner_id?': 'string',
        'create_time?': 'string', 'update_time?': 'string' }], 'next_page_token?': 'string' } },
    'opportunities.list': { docs: `${ref}/list-opportunities`, path: '/opportunities', ...windowed,
      params: list('`opportunity_title==Deal*` or `stage_id`'),
      result: { 'opportunities?': [{ id: 'string', opportunity_title: 'string', contact: { 'id?': 'string' },
        stage: { 'id?': 'string', 'name?': 'string' }, 'user?': { 'id?': 'string' }, 'estimated_close_time?': 'string',
        'created_time?': 'string', 'last_updated_time?': 'string' }], 'next_page_token?': 'string' } },
  },
});
