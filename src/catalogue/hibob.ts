import { defineProvider } from '../catalogue.js';

/** HiBob (Bob): an API service user's ID and token by HTTP Basic, the sign-in "Bob customers building integrations
 * for their own company should use"; apps other companies install use HiBob's OAuth 2, approved Marketplace partners
 * only: https://apidocs.hibob.com/docs/marketplace-partner-integrations-oauth-only.md
 * No endpoint names the company: a connection has no account id. */
const ref = 'https://apidocs.hibob.com/reference';
const timeOff = { requestId: 'integer', 'employeeId?': 'string', 'status?': 'string', 'type?': 'string',
  'startDate?': 'string', 'endDate?': 'string', 'date?': 'string' } as const;

export const hibob = defineProvider({
  id: 'hibob', name: 'HiBob', docs: 'https://apidocs.hibob.com/reference/authorization.md',
  categories: ['hr'],
  // A service user reads what its permission group allows, sensitive fields (SSN, a full date of birth) only with View
  // and Edit on them; the entry declares no pay, bank, identification or birth date key and no time-off type by name:
  // https://apidocs.hibob.com/docs/api-service-users.md
  fields: [{ name: 'serviceUserId', title: 'Service user ID', help: "The service user's ID, shown when a Bob admin creates it." },
    { name: 'serviceUserToken', title: 'Service user token', secret: true,
      help: "For your own Bob company: HiBob asks a company's own integrations to use service users, and apps other "
        + "companies install to use its OAuth 2 for approved Marketplace partners, which this connection does not offer. "
        + 'A Bob admin creates the service user under Service Users and adds it to a permission group: it reads only what '
        + 'that group allows (View on the root, about, employment and work categories for the people search, and time off '
        + 'permissions), and where the group allows it can also create, update, terminate and invite employees, add and '
        + 'delete their salary entries, change their bank account entries, submit and cancel time off, and read, upload '
        + 'and delete documents.' }],
  auth: [{ kind: 'key', send: { basic: ['{serviceUserId}', '{serviceUserToken}'] } }],
  // Limits are per endpoint (50 people searches a minute); a 429 states its reset in `X-RateLimit-Reset`, Unix epoch
  // time: https://apidocs.hibob.com/reference/rate-limiting.md
  // Its webhooks are signed with HMAC-SHA512 and are not declared:
  // https://apidocs.hibob.com/reference/getting-started-webhooks.md
  http: { baseUrl: 'https://api.hibob.com/v1', retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  // A service user with no permission gets an empty list: https://apidocs.hibob.com/reference/testing.md
  identify: { request: { method: 'POST', path: '/people/search', json: true } },
  operations: {
    // A read sent as POST ("Bulk read"), unpaged: every employee the service user can access, in one answer. With no
    // `fields`, the root, about, employment and work categories, as the group allows.
    'people.search': { docs: `${ref}/post_people-search.md`, method: 'POST', kind: 'read', path: '/people/search',
      records: 'employees',
      params: { showInactive: { in: 'body', type: 'boolean', description: 'Also terminated and former employees.' } },
      result: { employees: [{ id: 'string', 'firstName?': 'string', 'surname?': 'string', 'displayName?': 'string',
        'email?': 'string', 'work?': { 'title?': 'string', 'department?': 'string', 'site?': 'string' } }] } },
    'timeOffRequests.list': { docs: `${ref}/get_timeoff-whosout.md`, path: '/timeoff/whosout', records: 'outs',
      params: { from: { in: 'query', type: 'string', required: true, description: 'A date, YYYY-MM-DD.' },
        to: { in: 'query', type: 'string', required: true, description: 'A date, YYYY-MM-DD.' },
        includePending: { in: 'query', type: 'boolean', description: 'Also requests not approved yet.' } },
      result: { outs: [{ ...timeOff, 'employeeDisplayName?': 'string' }] } },
    'timeOffRequests.get': { docs: `${ref}/get_timeoff-employees-id-requests-requestid.md`,
      path: '/timeoff/employees/{id}/requests/{requestId}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true }, requestId: { in: 'path', type: 'integer', required: true } },
      result: { ...timeOff, 'createdOn?': 'string' } },
    'policyTypes.list': { docs: `${ref}/get_timeoff-policy-types.md`, path: '/timeoff/policy-types',
      result: { policyTypes: ['string'] } },
  },
});
