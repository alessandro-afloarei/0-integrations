import { defineProvider } from '../catalogue.js';
import { queryInt, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developer.deel.com/api/stable/hris-endpoints';
const profile = { hris_profile_id: { in: 'path', type: 'string', required: true, description: 'A person\'s `id` from people.list.' } } as const;
const person = { id: 'string', 'full_name?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'job_title?': 'string', 'hiring_status?': 'string', 'worker_id?': 'unknown', 'updated_at?': 'string' } as const;
export const deel = defineProvider({
  id: 'deel', name: 'Deel', docs: 'https://developer.deel.com/api/oauth', categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.deel.com/oauth2/authorize', tokenUrl: 'https://app.deel.com/oauth2/tokens', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, repeat: ['redirect_uri'], help: "It can also read people's birth dates, addresses, nationalities, national and tax ids, pay rates, gender, ethnicity and emergency contacts, and the reasons they give for time off." }, { kind: 'key', fields: [{ name: 'apiToken', title: 'Organization token', secret: true, help: 'For your own organization: an organization token, from All Settings, Developer, Tokens, acts for the whole organization. Give it the read scopes organizations:read, people:read, worker:read and time-off:read. Its Hide personally identifiable information and Hide compensation data switches redact those fields.' }] }],
  scopes: { default: ['organizations:read', 'people:read', 'worker:read', 'time-off:read'] },
  http: { baseUrl: 'https://api.letsdeel.com/rest', headers: { 'x-client-id': '{clientId}' }, retry: { defaultWaitMs: 1000 } },
  identify: { request: { path: '/organizations' }, id: 'data.0.id', name: 'data.0.name' },
  paging: { people: { kind: 'offset', send: { query: 'offset' }, list: 'data' }, timeOff: { kind: 'cursor', next: 'next', more: 'has_next_page', send: { query: 'next' } } },
  operations: {
    'people.list': { docs: `${ref}/people/get-people`, path: '/people', paging: 'people', records: 'data', params: { limit: queryInt, search: queryStr }, result: { data: [person] } },
    'people.get': { docs: `${ref}/people/get-person-by-id`, path: '/people/{hris_profile_id}', params: profile, result: { data: person } },
    'organizationStructures.list': { docs: `${ref}/organization-structure/get-organization-structures`, path: '/hris/organization_structures', params: { offset: { in: 'query', type: 'integer', description: '0 by default.' }, limit: { in: 'query', type: 'number' } }, result: { 'data?': [{ id: 'string', 'name?': 'string', 'type?': 'string', 'external_id?': 'string', 'teams_count?': 'integer', 'teams?': [{ 'id?': 'string', 'name?': 'string', 'parent?': 'string' }] }] } },
    'locations.list': { docs: 'https://developer.deel.com/api/stable/reference/endpoints/organizations/get-working-locations-v-2026-01-01', path: '/working-locations', result: { data: [{ id: 'number', name: 'string' }] } },
    'timeOffRequests.list': { docs: `${ref}/time-off/get-time-off-profile`, path: '/time_offs/profile/{hris_profile_id}', paging: 'timeOff', records: 'data', params: { ...profile, start_date: queryStr, end_date: queryStr, page_size: queryInt }, result: { data: [{ id: 'string', 'status?': 'string', 'start_date?': 'string', 'end_date?': 'string', 'time_off_type_id?': 'string', 'requested_at?': 'string', 'approved_at?': 'string', 'updated_at?': 'string' }] } },
    'policies.list': { docs: `${ref}/time-off/get-time-off-policies`, path: '/time_offs/profile/{hris_profile_id}/policies', params: profile, result: { 'policies?': [{ id: 'string', 'leave_type?': 'string', 'time_off_types?': [{ 'id?': 'string' }] }] } },
  },
  webhook: { kind: 'hmac', header: 'x-deel-signature', signed: 'POST{body}' },
});
