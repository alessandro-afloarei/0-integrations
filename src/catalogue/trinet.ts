import { defineProvider } from '../catalogue.js';

/** TriNet HR Platform (formerly Zenefits), read-only: OAuth 2 alone, for admins. TriNet registers the app, reviews its
 * scopes and whitelists its redirect URI before an integration goes live: https://developers.zenefits.com/reference/auth
 * Other scopes read SSNs, birth dates, home addresses, pay and bank accounts; never asked. No rate-limit answer stated;
 * 100 calls a minute per subscription: https://developers.zenefits.com/reference/developer-policy */
const person = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'preferred_name?': 'string',
  'employee_number?': 'string', 'status?': 'string', 'type?': 'string', 'work_email?': 'string' } as const;
const request = { id: 'string', 'status?': 'string', 'start_date?': 'string', 'end_date?': 'string', 'hours?': 'string',
  'created_date?': 'string', 'approved_date?': 'string', 'person?': { 'url?': 'string' } } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developers.zenefits.com/reference';

export const trinet = defineProvider({
  id: 'trinet', name: 'TriNet', docs: `${ref}/auth`,
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://secure.trinet.com/oauth2/platform-authorize/',
    tokenUrl: 'https://secure.trinet.com/oauth2/token/', authorizeParams: { response_type: 'code' } }],
  // `platform` is required on every request: https://developers.zenefits.com/reference/permissions
  scopes: { default: ['platform', 'companies', 'people', 'people.status', 'people.work_email', 'departments', 'locations',
    'time_off.vacation_requests', 'time_off.vacation_types'] },
  http: { baseUrl: 'https://api.trinet.com' },
  // One company per token, expanded inline: https://developers.zenefits.com/reference/inline-expansion
  identify: { request: { path: '/core/me', query: { includes: 'company' } }, id: 'data.company.id', name: 'data.company.name',
    rejectWhen: [{ path: 'data.uninstalled', equals: true, detail: 'uninstalled' }] },
  // The app's webhook secret, not its OAuth secret; no timestamp, no delivery id. A delivery holds the object as the REST
  // API answers it, the sample a person's bank account and routing numbers: https://developers.zenefits.com/reference/webhooks
  webhook: { kind: 'hmac', header: 'signature' },
  paging: { next: { kind: 'nextUrl', next: 'data.next_url' } },
  operations: {
    'people.list': { docs: `${ref}/people`, path: '/core/people', paging: 'next', records: 'data.data',
      params: { status: { in: 'query', type: 'string', description: '`active`, `terminated`, `leave_of_absence`, `requested`, `setup` or `deleted`.' },
        first_name: { in: 'query', type: 'string' }, last_name: { in: 'query', type: 'string' },
        department: { in: 'query', type: 'string', description: 'A department\'s id.' },
        location: { in: 'query', type: 'string', description: 'A location\'s id.' }, ...limit },
      result: { data: { data: [person] } } },
    'people.get': { docs: `${ref}/people`, path: '/core/people/{id}', notFound: 'null', params: id, result: { data: person } },
    'departments.list': { docs: `${ref}/department`, path: '/core/departments', paging: 'next', records: 'data.data', params: limit,
      result: { data: { data: [{ id: 'string', 'name?': 'string' }] } } },
    'locations.list': { docs: `${ref}/location`, path: '/core/locations', paging: 'next', records: 'data.data', params: limit,
      result: { data: { data: [{ id: 'string', 'name?': 'string', 'city?': 'string', 'state?': 'string', 'country?': 'string' }] } } },
    'vacationRequests.list': { docs: `${ref}/vacation-requests`, path: '/time_off/vacation_requests', paging: 'next', records: 'data.data',
      params: { status: { in: 'query', type: 'string', description: '`requested`, `approved`, `denied`, `cancelled` or `deleted`.' },
        person: { in: 'query', type: 'string', description: 'A person\'s id.' },
        start_date_after: { in: 'query', type: 'string', description: 'Starting on or after this date (YYYY-MM-DD).' },
        end_date_before: { in: 'query', type: 'string', description: 'Ending on or before this date (YYYY-MM-DD).' }, ...limit },
      result: { data: { data: [request] } } },
    'vacationRequests.get': { docs: `${ref}/vacation-requests`, path: '/time_off/vacation_requests/{id}', notFound: 'null', params: id,
      result: { data: request } },
    'vacationTypes.list': { docs: `${ref}/vacation-types`, path: '/time_off/vacation_types', paging: 'next', records: 'data.data',
      params: limit, result: { data: { data: [{ id: 'string', 'name?': 'string', 'status?': 'string', 'counts_as?': 'string' }] } } },
  },
});
