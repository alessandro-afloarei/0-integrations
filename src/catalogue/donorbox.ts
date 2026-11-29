import { defineProvider } from '../catalogue.js';

/** Donorbox: the organization's login email and API key as Basic, reads only, a paid add-on ($17 a month). Each list
 * answers a JSON array; `page` and `per_page` (50 by default, at most 100) are sent by the app: the README does not say
 * where pages start. Its whole reference is the README of https://github.com/donorbox/donorbox-api, which
 * https://donorbox.org links. */
const ref = 'https://github.com/donorbox/donorbox-api';
const pages = { page: { in: 'query', type: 'integer' },
  per_page: { in: 'query', type: 'integer', description: '50 by default, at most 100.' },
  order: { in: 'query', type: 'string', enum: ['asc', 'desc'], description: 'desc by default.' } } as const;
const person = { 'id?': 'integer', 'name?': 'string', 'email?': 'string' } as const;
const named = { 'id?': 'integer', 'name?': 'string' } as const;

export const donorbox = defineProvider({
  id: 'donorbox', name: 'Donorbox', docs: `${ref}#make-api-calls-to-donorbox`,
  categories: ['finance'],
  fields: [{ name: 'email', title: 'Login email', help: 'The email your organization signs in to Donorbox with.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'Under Account, then API & Zapier Integration: Enable API & Zapier Integration, then Set new API Key (API access costs $17 a month); the key is shown once.' }],
  auth: [{ kind: 'key', send: { basic: ['{email}', '{apiKey}'] } }],
  http: { baseUrl: 'https://donorbox.org/api/v1' },
  identify: { request: { path: '/campaigns' } },
  operations: {
    'donors.list': { docs: `${ref}#donors`, path: '/donors',
      params: { id: { in: 'query', type: 'integer' }, email: { in: 'query', type: 'string' },
        first_name: { in: 'query', type: 'string' }, last_name: { in: 'query', type: 'string' }, ...pages },
      result: [{ id: 'integer', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'phone?': 'string',
        'donations_count?': 'integer', 'created_at?': 'string', 'updated_at?': 'string' }] },
    'donations.list': { docs: `${ref}#donations`, path: '/donations',
      params: { id: { in: 'query', type: 'integer' }, email: { in: 'query', type: 'string' }, donor_id: { in: 'query', type: 'integer' },
        campaign_id: { in: 'query', type: 'integer' },
        date_from: { in: 'query', type: 'string', description: 'YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY.' },
        date_to: { in: 'query', type: 'string', description: 'YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY.' }, ...pages },
      result: [{ id: 'integer', 'campaign?': named, 'donor?': person, 'amount?': 'string', 'currency?': 'string',
        'status?': 'string', 'recurring?': 'boolean', 'donation_date?': 'string' }] },
    'plans.list': { docs: `${ref}#plans`, path: '/plans',
      params: { email: { in: 'query', type: 'string' }, donor_id: { in: 'query', type: 'integer' },
        campaign_id: { in: 'query', type: 'integer' }, ...pages },
      result: [{ id: 'integer', 'campaign?': named, 'donor?': person, 'type?': 'string', 'amount?': 'string', 'status?': 'string',
        'started_at?': 'string', 'next_donation_date?': 'string' }] },
  },
});
