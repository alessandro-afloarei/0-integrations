import { defineProvider } from '../catalogue.js';

/** Remote API v1: OAuth 2 for a partner's product (Remote's partnerships team provisions the client and its scopes, and
 * your callback URL is registered by Remote when your credentials are created), then a Customer API token for your own
 * company, which acts as its admin and reaches what the OAuth 2 help names; the entry declares none of that data.
 * Remote offers no read of locations. */
const hosts = ['gateway.remote.com', 'gateway.remote-sandbox.com'] as const;
const host = { name: 'host', title: 'Environment', choices: hosts, default: 'gateway.remote.com',
  help: 'Production, or the sandbox; each has its own tokens and data.' } as const;
const employment = { id: 'string', full_name: 'string', status: 'string', type: 'string', 'job_title?': 'string',
  'employment_model?': 'string', 'work_email?': 'string', 'department_id?': 'string' } as const;
// A time-off record's type is left out: its values name sick, pregnancy, maternity and medical leave. Its free-text
// notes are left out too.
const timeoff = { id: 'string', employment_id: 'string', status: 'string', start_date: 'string', end_date: 'string',
  'leave_policy_variant_id?': 'string', 'updated_at?': 'string' } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const ref = 'https://developer.remote.com/reference';

export const remote = defineProvider({
  id: 'remote', name: 'Remote', docs: 'https://developer.remote.com/docs/authorization-code-flow',
  categories: ['hr'],
  // "For partners, the environment is set by the gateway host you call and the credentials you were provisioned":
  // https://developer.remote.com/docs/authentication
  fields: [{ ...host, app: true,
    help: 'Production, or the sandbox: the one your partner credentials were provisioned for. Each has its own data.' }],
  // The token requests take the client id and secret in HTTP Basic, "the raw unencoded value" (a client id may hold
  // `+`), never in the body alone: https://developer.remote.com/docs/authorization-code-flow
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/auth/oauth2/authorize', tokenUrl: 'https://{host}/auth/oauth2/token',
    clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' },
    help: "Only an Owner or Admin of your Remote company can approve it. It acts as you for that one company and can also read employees' home addresses, bank account details, personal details such as dates of birth, tax details and emergency contacts, and contractors' pay rates." },
  { kind: 'key', fields: [host, { name: 'apiToken', title: 'API token', secret: true,
    help: 'For your own Remote company: a Customer API token a company admin or owner generates under Company Settings, then Integrations & APIs, with read access to employments, departments and time off. It acts as that admin. ra_live_ tokens are for production, ra_test_ for the sandbox. A product for other companies uses the OAuth 2 sign-in.' }] }],
  scopes: { default: ['employment:read', 'company_department:read', 'timeoff:read'] },
  // No revoke: its OAuth page documents none an app can call: https://developer.remote.com/docs/authorization-code-flow
  // Limits per company (per client id for partners): https://developer.remote.com/docs/rate-limit
  http: { baseUrl: 'https://{host}', host: hosts, retry: { wait: { header: 'x-ratelimit-reset', unit: 'ms' } } },
  identify: { request: { path: '/v1/identity/current' }, id: 'data.company.id', name: 'data.company.name' },
  errors: { detail: ['message.code', 'message.0.code'] },
  // Hex HMAC-SHA256 of `{body}:{timestamp}` keyed by the callback's signing key; deliveries name records by id only:
  // https://developer.remote.com/docs/verifying-webhooks. No delivery id is declared: the page asks to de-duplicate on
  // an event id, and the payloads hold none.
  webhook: { kind: 'hmac', header: 'x-remote-signature', signed: '{body}:{timestamp}',
    timestamp: { header: 'x-remote-timestamp', unit: 'epochMs' } },
  paging: {
    employments: { kind: 'page', send: { query: 'page' }, list: 'data.employments', total: { pages: 'data.total_pages' } },
    departments: { kind: 'page', send: { query: 'page' }, list: 'data.company_departments', total: { pages: 'total_pages' } },
    timeoffs: { kind: 'page', send: { query: 'page' }, list: 'data.timeoffs', total: { pages: 'data.total_pages' } },
  },
  operations: {
    'employments.list': { docs: `${ref}/get_v1_employments`, path: '/v1/employments', paging: 'employments', records: 'data.employments',
      params: { company_id: { in: 'query', type: 'string' },
        email: { in: 'query', type: 'string', description: 'The login email.' },
        name: { in: 'query', type: 'string', description: 'Words of the employee\'s name, each matched in part.' },
        status: { in: 'query', type: 'string', description: 'One or more statuses, comma separated (`active`, `incomplete`, …).' },
        ...pageSize },
      result: { data: { employments: [employment] } } },
    'employments.get': { docs: `${ref}/get_v1_employments_employment_id`, path: '/v1/employments/{employment_id}', notFound: 'null',
      params: { employment_id: { in: 'path', type: 'string', required: true } }, result: { data: { employment } } },
    'companyDepartments.list': { docs: `${ref}/get_v1_company-departments`, path: '/v1/company-departments', paging: 'departments',
      records: 'data.company_departments',
      params: { company_id: { in: 'query', type: 'string', required: true, description: 'The company\'s id (identify\'s).' }, ...pageSize },
      result: { data: { company_departments: [{ id: 'string', company_id: 'string', name: 'string' }] } } },
    'timeoff.list': { docs: `${ref}/get_v1_timeoff`, path: '/v1/timeoff', paging: 'timeoffs', records: 'data.timeoffs',
      params: { employment_id: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', description: '`requested`, `approved`, `cancelled`, `declined`, `taken` or `cancel_requested`.' },
        start_date: { in: 'query', type: 'string', description: 'An ISO 8601 date; with `end_date`, the records overlapping the window.' },
        end_date: { in: 'query', type: 'string', description: 'An ISO 8601 date.' },
        page_size: { in: 'query', type: 'integer', description: '20 by default, at most 500.' } },
      result: { data: { timeoffs: [timeoff] } } },
    'timeoff.get': { docs: `${ref}/get_v1_timeoff_id`, path: '/v1/timeoff/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { data: { timeoff } } },
    'timeoffTypes.list': { docs: `${ref}/get_v1_timeoff_types`, path: '/v1/timeoff/types',
      params: { type: { in: 'query', type: 'string', enum: ['contractor', 'full_time'], description: 'Full-time types when not given.' } },
      result: { data: { timeoff_types: [{ name: 'string', 'description?': 'string' }] } } },
  },
});
