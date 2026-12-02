import { defineProvider } from '../catalogue.js';

/** Deel on OAuth 2, an app "acting as the organization" (its client id in `x-client-id` on every call), open to every
 * Deel customer once Deel reviews it; tokens and OAuth apps need the Customer Due Diligence check; refresh tokens are
 * single-use. The organization token reads what the OAuth 2 help names; none is declared:
 * https://developer.deel.com/api/stable/partners/publishing-to-app-store */
const ref = 'https://developer.deel.com/api/stable/hris-endpoints';
const profile = { hris_profile_id: { in: 'path', type: 'string', required: true, description: 'A person\'s `id` from people.list.' } } as const;
const person = { id: 'string', 'full_name?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'job_title?': 'string',
  'hiring_status?': 'string', 'worker_id?': 'unknown', 'updated_at?': 'string' } as const;

export const deel = defineProvider({
  id: 'deel', name: 'Deel', docs: 'https://developer.deel.com/api/oauth',
  categories: ['hr'],
  // The token and refresh requests take HTTP Basic as the page writes it, "base64(client_id:client_secret)": the pair
  // raw, not form-encoded first. No real exchange has been recorded yet.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.deel.com/oauth2/authorize', tokenUrl: 'https://app.deel.com/oauth2/tokens', clientAuth: 'basicRaw',
    authorizeParams: { response_type: 'code' }, repeat: ['redirect_uri'],
    help: "It can also read people's birth dates, addresses, nationalities, national and tax ids, pay rates, gender, ethnicity and emergency contacts, and the reasons they give for time off." },
    { kind: 'key', fields: [{ name: 'apiToken', title: 'Organization token', secret: true,
      help: 'For your own organization: an organization token, from All Settings, Developer, Tokens, acts for the whole organization. Give it the read scopes organizations:read, people:read, worker:read and time-off:read. Its Hide personally identifiable information and Hide compensation data switches redact those fields.' }] }],
  // The organization and its working locations, people and org structures, each person's time off and policies.
  scopes: { default: ['organizations:read', 'people:read', 'worker:read', 'time-off:read'] },
  // No revoke: the page asks an app to "Revoke tokens when users disconnect or log out" and names no endpoint: https://developer.deel.com/api/oauth
  http: { baseUrl: 'https://api.letsdeel.com/rest', headers: { 'x-client-id': '{clientId}' },
    // 5 requests a second per organization, a rolling one-second window, no rate-limit headers:
    // https://developer.deel.com/api/stable/rate-limits
    retry: { defaultWaitMs: 1_000 } },
  identify: { request: { path: '/organizations' }, id: 'data.0.id', name: 'data.0.name' },
  paging: { people: { kind: 'offset', send: { query: 'offset' }, list: 'data' },
    timeOff: { kind: 'cursor', next: 'next', more: 'has_next_page', send: { query: 'next' } } },
  operations: {
    'people.list': { docs: `${ref}/people/get-people`, path: '/people', paging: 'people', records: 'data',
      params: { limit: { in: 'query', type: 'integer' }, search: { in: 'query', type: 'string' } }, result: { data: [person] } },
    'people.get': { docs: `${ref}/people/get-person-by-id`, path: '/people/{hris_profile_id}', params: profile, result: { data: person } },
    // One page, offset and limit plain: its `data` is optional and no count is stated, so no walk has an end to read.
    'organizationStructures.list': { docs: `${ref}/organization-structure/get-organization-structures`,
      path: '/hris/organization_structures',
      params: { offset: { in: 'query', type: 'integer', description: '0 by default.' }, limit: { in: 'query', type: 'number' } },
      result: { 'data?': [{ id: 'string', 'name?': 'string', 'type?': 'string', 'external_id?': 'string', 'teams_count?': 'integer',
        'teams?': [{ 'id?': 'string', 'name?': 'string', 'parent?': 'string' }] }] } },
    'locations.list': { docs: 'https://developer.deel.com/api/stable/reference/endpoints/organizations/get-working-locations-v-2026-01-01',
      path: '/working-locations', result: { data: [{ id: 'number', name: 'string' }] } },
    'timeOffRequests.list': { docs: `${ref}/time-off/get-time-off-profile`, path: '/time_offs/profile/{hris_profile_id}',
      paging: 'timeOff', records: 'data',
      params: { ...profile, start_date: { in: 'query', type: 'string' }, end_date: { in: 'query', type: 'string' },
        page_size: { in: 'query', type: 'integer' } },
      result: { data: [{ id: 'string', 'status?': 'string', 'start_date?': 'string', 'end_date?': 'string', 'time_off_type_id?': 'string',
        'requested_at?': 'string', 'approved_at?': 'string', 'updated_at?': 'string' }] } },
    // One worker's policies, so ids alone: a policy's or a type's name beside one person can say what kind of leave
    // they may take. The organization's own policy list names each by its id.
    'policies.list': { docs: `${ref}/time-off/get-time-off-policies`, path: '/time_offs/profile/{hris_profile_id}/policies',
      params: profile,
      result: { 'policies?': [{ id: 'string', 'leave_type?': 'string', 'time_off_types?': [{ 'id?': 'string' }] }] } },
  },
  // https://developer.deel.com/api/stable/webhooks/introduction: HMAC-SHA256, hex, of "POST" and the raw body, by the
  // subscription's key; no timestamp. Repeats: the sample dedupes on `data.meta.event_id`, on no event page, so no
  // delivery id. Events carry birth dates, gross salaries, compensation and its changes, KYC identity, immigration
  // cases, background-check results, payslips, tax documents; a worker update names a changed address, phone or custom
  // field.
  webhook: { kind: 'hmac', header: 'x-deel-signature', signed: 'POST{body}' },
});
