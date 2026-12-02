import { defineProvider } from '../catalogue.js';

/** Factorial HR, API version 2026-10-01: OAuth 2 for the company (an admin makes the app under Settings; an app for
 * other companies registers with Factorial and agrees its scopes), then the key, which reaches every scope: all the
 * OAuth 2 help names, and more. The entry declares none of that data. 429s: https://apidoc.factorialhr.com/docs/faqs */
const employee = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string', 'location_id?': 'string',
  'manager_id?': 'string', 'active?': 'boolean', 'updated_at?': 'string' } as const;
const leave = { id: 'string', 'employee_id?': 'string', 'start_on?': 'string', 'finish_on?': 'string', 'leave_type_id?': 'string',
  'approved?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '100 by default and at most.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://apidoc.factorialhr.com/reference/get_api-2026-10-01-resources';

export const factorial = defineProvider({
  id: 'factorial', name: 'Factorial', docs: 'https://apidoc.factorialhr.com/docs/authentication',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own company: a key a Factorial admin creates under Settings, then API Keys. It reaches every scope and does not expire. An app other companies connect uses the OAuth 2 sign-in.' }],
  // A company token (`resource_owner_type=company`); without it the token is a user's:
  // https://apidoc.factorialhr.com/docs/oauth2-partner-guide. An app for other companies registers with Factorial:
  // https://apidoc.factorialhr.com/docs/getting-started
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.factorialhr.com/oauth/authorize', tokenUrl: 'https://id.factorialhr.com/api/oauth/token',
    authorizeParams: { response_type: 'code', resource_owner_type: 'company' },
    help: "A Factorial admin must be signed in to authorize it. It gets a company token, like an API key, limited to employees, locations and time off: across the whole company it can read and change them, employees' social security numbers, national ids, bank details, birthdays, home addresses and certified disability levels included." },
  { kind: 'key', send: { header: 'x-api-key' } }],
  scopes: { default: ['employees', 'company_locations', 'time_off'] },
  // Factorial ID's "Revoke" endpoint, its server's RFC 7009 `revocation_endpoint`; the refresh token first (§2.1), which
  // a company token always has ("Lifetime 1 hour (requires refresh token to renew)"), else the access token. The page
  // states no client authentication and the metadata lists no `revocation_endpoint_auth_methods_supported`, so HTTP
  // Basic, RFC 8414 §2's default, form-encoded as RFC 6749 §2.3.1 says:
  // https://apidoc.factorialhr.com/docs/oauth-2, https://id.factorialhr.com/.well-known/oauth-authorization-server
  revoke: { client: { url: 'https://id.factorialhr.com/api/oauth/revoke', token: ['refresh', 'access'],
    body: { token: '{token}' }, clientAuth: 'basic' } },
  http: { baseUrl: 'https://api.factorialhr.com/api/2026-10-01/resources', retry: {} },
  identify: { request: { path: '/api_public/credentials' }, id: 'data.0.company_id', name: 'data.0.name' },
  // The secret is the `challenge` the app sets on its subscription (sent only when one is set); no delivery id:
  // https://apidoc.factorialhr.com/docs/webhooks-what. "Deliveries may include personal and financial fields such as
  // national identifiers, bank details and social security numbers":
  // https://apidoc.factorialhr.com/docs/payloads-event-types
  webhook: { kind: 'token', header: 'x-factorial-wh-challenge' },
  paging: { cursor: { kind: 'cursor', next: 'meta.end_cursor', more: 'meta.has_next_page', send: { query: 'after_id' } } },
  operations: {
    'employees.list': { docs: `${ref}-employees-employees`, path: '/employees/employees', paging: 'cursor', records: 'data',
      params: { full_text_name: { in: 'query', type: 'string', description: 'A name to match.' },
        only_active: { in: 'query', type: 'boolean', description: 'true keeps the employees not terminated as of today; false has no effect. The schema marks it required.' },
        only_managers: { in: 'query', type: 'boolean', description: 'true keeps the employees with a direct report; false has no effect. The schema marks it required.' },
        ...limit },
      result: { data: [employee] } },
    'employees.get': { docs: `${ref}-employees-employees-id`, path: '/employees/employees/{id}', notFound: 'null', params: id, result: employee },
    'teams.list': { docs: `${ref}-teams-teams`, path: '/teams/teams', paging: 'cursor', records: 'data', params: limit,
      result: { data: [{ id: 'string', 'name?': 'string', 'description?': 'string', 'parent_team_id?': 'string', 'depth?': 'integer' }] } },
    'locations.list': { docs: `${ref}-locations-locations`, path: '/locations/locations', paging: 'cursor', records: 'data', params: limit,
      result: { data: [{ id: 'string', 'name?': 'string', 'main?': 'boolean', 'timezone?': 'string', 'city?': 'string', 'country?': 'string' }] } },
    'leaves.list': { docs: `${ref}-timeoff-leaves`, path: '/timeoff/leaves', paging: 'cursor', records: 'data',
      params: { 'employee_ids[]': { in: 'query', type: 'string', description: 'One employee\'s id.' },
        from: { in: 'query', type: 'string', description: 'Leaves ending on or after this date (YYYY-MM-DD).' },
        to: { in: 'query', type: 'string', description: 'Leaves starting on or before this date (YYYY-MM-DD).' },
        include_pending: { in: 'query', type: 'boolean', description: 'Alone, only the leaves awaiting a decision.' },
        include_deleted_leaves: { in: 'query', type: 'boolean', description: 'Deleted leaves are left out when not given. The schema marks it required.' },
        ...limit },
      result: { data: [leave] } },
    'leaves.get': { docs: `${ref}-timeoff-leaves-id`, path: '/timeoff/leaves/{id}', notFound: 'null', params: id, result: leave },
    'leaveTypes.list': { docs: `${ref}-timeoff-leave-types`, path: '/timeoff/leave_types', paging: 'cursor', records: 'data', params: limit,
      result: { data: [{ id: 'string', 'name?': 'string', 'identifier?': 'string', 'active?': 'boolean', 'approval_required?': 'boolean' }] } },
  },
});
