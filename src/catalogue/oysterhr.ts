import { defineProvider } from '../catalogue.js';

/** Oyster HR: a Developer App's client credentials buy a two-hour token, "for internal company use"; Oyster restricts
 * them and grants access on request to api-support@oysterhr.com. The `read` scope also reads salaries, dates of birth,
 * home addresses, phone numbers and tax ids on engagements, which the entry declares none of, and no time-off type or
 * reason. */
const ref = 'https://docs.oysterhr.com/reference';
const engagement = { engagementId: 'string', engagementType: 'string', 'state?': 'string', role: 'string', startDate: 'string',
  countryCode: 'string', personalDetails: { 'name?': 'string' }, 'department?': { 'departmentId?': 'string', 'name?': 'string' } } as const;
const request = { timeOffRequestId: 'string', engagement: { engagementId: 'string' }, startDate: 'string', endDate: 'string',
  state: 'string', 'submittedAt?': 'string', 'approvedAt?': 'string' } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;

export const oysterhr = defineProvider({
  id: 'oysterhr', name: 'Oyster HR', docs: 'https://docs.oysterhr.com/docs/client-credentials-authorization.md',
  categories: ['hr'],
  fields: [{ name: 'clientId', title: 'Client ID',
    help: 'For your own Oyster company: Oyster offers client credentials for internal company use; an app other companies '
      + 'authorize uses its authorization code grant, which this connection does not offer. Oyster restricts client '
      + 'credentials: ask api-support@oysterhr.com for access, then create a Developer App in the Developer tab with the '
      + "read scope. The read scope reads the company's data, engagements' salaries, dates of birth and home addresses "
      + 'included.' },
  { name: 'clientSecret', title: 'Client secret', secret: true }],
  // Apps other companies authorize use its authorization code grant, whose authorize URL is given per app:
  // https://docs.oysterhr.com/docs/partner-guide-to-authorizing-access-to-developer-application.md
  auth: [{ kind: 'token', request: { url: 'https://api.oysterhr.com/oauth2/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}', scope: 'read' } } }],
  // 300 requests per 5 minutes per company, and a 429 states its `Retry-After`:
  // https://docs.oysterhr.com/docs/understanding-rate-limiting.md
  http: { baseUrl: 'https://api.oysterhr.com', retry: { onlyStated: true } },
  errors: { detail: 'errors.0.type' },
  identify: { request: { path: '/v1/company' }, id: 'data.companyId', name: 'data.name' },
  // The app's shared secret comes back as `Authorization: Bearer <secret>`: the app passes that whole value as the
  // secret. `id` is "the globally unique ID for this webhook notification"; the events read carry ids and a state:
  // https://docs.oysterhr.com/docs/getting-started-with-webhooks.md
  webhook: { kind: 'token', header: 'authorization', deliveryId: { body: ['id'] } },
  // Pages count from 1 (each list's `firstUrl` ends `page=1`), `meta.pages` the total.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.pages' } } },
  operations: {
    'engagements.list': { docs: `${ref}/get_v1-engagements.md`, path: '/v1/engagements', paging: 'page', records: 'data',
      result: { data: [engagement] } },
    'engagements.get': { docs: `${ref}/get_v1-engagements-id.md`, path: '/v1/engagements/{id}', params: id,
      result: { data: engagement } },
    'departments.list': { docs: `${ref}/get_v1-departments.md`, path: '/v1/departments', paging: 'page', records: 'data',
      result: { data: [{ departmentId: 'string', name: 'string', 'description?': 'string', engagementsCount: 'integer' }] } },
    'timeOffRequests.list': { docs: `${ref}/get_v1-time-off-requests.md`, path: '/v1/time_off/requests', paging: 'page',
      records: 'data', result: { data: [request] } },
    'timeOffRequests.get': { docs: `${ref}/get_v1-time-off-requests-id.md`, path: '/v1/time_off/requests/{id}', params: id,
      result: { data: request } },
  },
});
