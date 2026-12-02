import { defineProvider } from '../catalogue.js';

/** Justworks Public API v1: OAuth 2 alone. Justworks sets up the application for approved partners (staff-assisted);
 * each customer company authorizes it. Other scopes read dates of birth, pay, tax ids, sex, addresses and bank
 * accounts; never asked. 300 calls a minute per application, its installations included:
 * https://developer.justworks.com/docs/guides/rate-limits */
const ref = 'https://developer.justworks.com/api-reference/v1';
const member = { id: 'string', company_id: 'string', name: { given_name: 'string', family_name: 'string', 'preferred_name?': 'string' },
  active: 'boolean', 'job_title?': 'string', 'department?': { 'id?': 'string', 'name?': 'string' }, 'updated_at?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 100; 100 by default.' } } as const;

export const justworks = defineProvider({
  id: 'justworks', name: 'Justworks', docs: 'https://developer.justworks.com/docs/authentication/oauth',
  categories: ['hr'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://payroll.justworks.com/oauth/authorize',
    tokenUrl: 'https://public-api.justworks.com/oauth/token', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['company.basic:read', 'member.basic:read', 'time_off:read'] },
  // No revoke: the page asks for two ("revoke both its access token and refresh token", "Send each token in a separate
  // request with its matching token_type_hint. Attempt both requests even if one fails."), and a revoke the engine
  // sends is one request (the waiting list): https://developer.justworks.com/docs/authentication/oauth
  http: { baseUrl: 'https://public-api.justworks.com', retry: {} },
  identify: { request: { path: '/v1/company' }, id: 'id', name: 'display_name' },
  // Comma-separated lowercase hex HMAC-SHA256 over `{timestamp}.{body}`, the Unix seconds checked as the page asks
  // ("within a tolerance appropriate for your system's clock synchronization"), in the library's 300 s. Deduped on the
  // envelope's `id`; "member events can contain personal data": a profile update's member "can include names, contact
  // details, department, job title, and employment start date", and its `addresses`, whose types include `home`. "If
  // your endpoint returns a 4xx to a genuine delivery, for example because of a secret mismatch, the webhook closes.":
  // https://developer.justworks.com/docs/guides/webhooks
  webhook: { kind: 'hmac', header: 'x-justworks-webhook-signature', between: ',', signed: '{timestamp}.{body}',
    timestamp: { header: 'x-justworks-webhook-signature-timestamp' }, deliveryId: { body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', send: { query: 'cursor' } } },
  operations: {
    'members.list': { docs: `${ref}#tag/members/operation/listMembers`, path: '/v1/members', paging: 'cursor', records: 'items',
      params: { status: { in: 'query', type: 'string', enum: ['active', 'terminated'] },
        updated_at_gte: { in: 'query', type: 'string', description: 'Updated on or after this date (YYYY-MM-DD).' }, ...limit },
      result: { items: [member] } },
    'members.get': { docs: `${ref}#tag/members/operation/getMemberByID`, path: '/v1/members/{member_id}', notFound: 'null',
      params: { member_id: { in: 'path', type: 'string', required: true } }, result: member },
    // The company's departments come with the company.
    'departments.list': { docs: `${ref}#tag/companies/operation/getCompany`, path: '/v1/company',
      result: { departments: [{ id: 'string', name: 'string' }] } },
    'timeOffRequests.list': { docs: `${ref}#tag/time-off/operation/listTimeOffRequests`, path: '/v1/time-off/requests',
      paging: 'cursor', records: 'items',
      params: { start_date: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        end_date: { in: 'query', type: 'string', required: true, description: 'YYYY-MM-DD.' },
        member_id: { in: 'query', type: 'string' }, policy_id: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['requested', 'approved', 'declined', 'cancelled', 'deleted', 'manual'] },
        ...limit },
      result: { items: [{ id: 'string', member_id: 'string', policy_id: 'string', start_date: 'string', end_date: 'string',
        unit_type: 'string', amount: 'number', status: 'string' }] } },
    'timeOffPolicies.list': { docs: `${ref}#tag/time-off/operation/listTimeOffPolicies`, path: '/v1/time-off/policies',
      paging: 'cursor', records: 'items',
      params: { status: { in: 'query', type: 'string', enum: ['active', 'inactive'] }, ...limit },
      result: { items: [{ id: 'string', name: 'string', status: 'string', type: 'string', effective_date: 'string' }] } },
  },
});
