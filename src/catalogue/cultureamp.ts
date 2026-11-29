import { defineProvider } from '../catalogue.js';

/** Culture Amp: a client ID and secret an Account Owner creates buy a token for the whole account within the
 * credential's permissions; an app for other companies needs Culture Amp's Product & Technology Partner programme,
 * then takes each customer's own credentials: https://docs.api.cultureamp.com/docs/partner-guide-getting-credentials.md
 * The token also reads dates of birth and managers' ratings and answers; the entry declares none. */
const employee = { id: 'string', name: 'string', 'employeeIdentifier?': 'string', 'email?': 'string',
  'preferredName?': 'string', 'startDate?': 'string', 'endDate?': 'string', processedAt: 'string' } as const;
const afterDate = { after_date: { in: 'query', type: 'string', description: 'RFC 3339; records processed after it.' } } as const;
const ref = 'https://docs.api.cultureamp.com/reference';

export const cultureamp = defineProvider({
  id: 'cultureamp', name: 'Culture Amp', docs: 'https://docs.api.cultureamp.com/docs/customer-guide-authentication.md',
  categories: ['hr'],
  fields: [{ name: 'clientId', title: 'Client ID',
    help: 'An API credential from Settings, then API, made by an Account Owner, with the employees-read and performance-evaluations-read permissions.' },
  { name: 'clientSecret', title: 'Client secret', secret: true }],
  // The scope names the production API's entity and the two permissions the reads need, never the demographics one:
  // https://docs.api.cultureamp.com/docs/customer-guide-authorization-scopes.md
  auth: [{ kind: 'token', request: { url: 'https://api.cultureamp.com/v1/oauth2/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}',
      scope: 'target-entity:8ed17dce-9eca-4383-a9e1-54f82c362b6d:employees-read,performance-evaluations-read' } } }],
  // Retry a 429 or a 503 with a backoff: https://docs.api.cultureamp.com/docs/resources-usage-limits.md
  http: { baseUrl: 'https://api.cultureamp.com/v1', retry: {} },
  identify: { request: { path: '/employees' } },
  // A page holds `pagination.nextPath` while more remain: https://docs.api.cultureamp.com/docs/resources-pagination.md
  paging: { next: { kind: 'nextUrl', next: 'pagination.nextPath' } },
  operations: {
    'employees.list': { docs: `${ref}/list-employees.md`, path: '/employees', paging: 'next', records: 'data',
      params: { email: { in: 'query', type: 'string' }, employee_identifier: { in: 'query', type: 'string',
        description: 'The company\'s own employee id; it wins over `email`.' } },
      result: { data: [employee] } },
    'employees.get': { docs: `${ref}/get-employee.md`, path: '/employees/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { data: employee } },
    'performanceCycles.list': { docs: `${ref}/list-performance-cycles.md`, path: '/performance-cycles', paging: 'next',
      records: 'data', params: { state: { in: 'query', type: 'string', enum: ['active', 'closed', 'ready'] }, ...afterDate },
      result: { data: [{ id: 'string', name: 'string', state: 'string', createdAt: 'string', updatedAt: 'string',
        processedAt: 'string' }] } },
    // A review's rating and answers are left out: a manager's words about a person.
    'managerReviews.list': { docs: `${ref}/list-manager-reviews.md`, path: '/manager-reviews', paging: 'next',
      records: 'data', params: afterDate,
      result: { data: [{ managerReviewId: 'string', 'performanceCycleId?': 'string', employeeId: 'string',
        'managerId?': 'string', 'status?': 'string', 'reviewAcknowledged?': 'boolean', 'completedAt?': 'string',
        updatedAt: 'string' }] } },
  },
});
