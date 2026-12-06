import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://docs.oysterhr.com/reference';
const engagement = { engagementId: 'string', engagementType: 'string', 'state?': 'string', role: 'string', startDate: 'string', countryCode: 'string', personalDetails: { 'name?': 'string' }, 'department?': { 'departmentId?': 'string', 'name?': 'string' } } as const;
const request = { timeOffRequestId: 'string', engagement: { engagementId: 'string' }, startDate: 'string', endDate: 'string', state: 'string', 'submittedAt?': 'string', 'approvedAt?': 'string' } as const;
const id = { id: pathStr } as const;
export const oysterhr = defineProvider({
  id: 'oysterhr', name: 'Oyster HR', docs: 'https://docs.oysterhr.com/docs/client-credentials-authorization.md', categories: ['hr'],
  fields: [{ name: 'clientId', title: 'Client ID', help: 'For your own Oyster company: Oyster offers client credentials for internal company use; an app other companies '
    + 'authorize uses its authorization code grant, which this connection does not offer. Oyster restricts client '
    + 'credentials: ask api-support@oysterhr.com for access, then create a Developer App in the Developer tab with the '
    + "read scope. The read scope reads the company's data, engagements' salaries, dates of birth and home addresses "
    + 'included.' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://api.oysterhr.com/oauth2/token', body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}', scope: 'read' } } }],
  http: { baseUrl: 'https://api.oysterhr.com', retry: { onlyStated: true } },
  errors: { detail: 'errors.0.type' },
  identify: { request: { path: '/v1/company' }, id: 'data.companyId', name: 'data.name' },
  webhook: { kind: 'token', header: 'authorization', deliveryId: { body: ['id'] } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.pages' } } },
  operations: {
    'engagements.list': { docs: `${ref}/get_v1-engagements.md`, path: '/v1/engagements', paging: 'page', records: 'data', result: { data: [engagement] } },
    'engagements.get': { docs: `${ref}/get_v1-engagements-id.md`, path: '/v1/engagements/{id}', params: id, result: { data: engagement } },
    'departments.list': { docs: `${ref}/get_v1-departments.md`, path: '/v1/departments', paging: 'page', records: 'data', result: { data: [{ departmentId: 'string', name: 'string', 'description?': 'string', engagementsCount: 'integer' }] } },
    'timeOffRequests.list': { docs: `${ref}/get_v1-time-off-requests.md`, path: '/v1/time_off/requests', paging: 'page', records: 'data', result: { data: [request] } },
    'timeOffRequests.get': { docs: `${ref}/get_v1-time-off-requests-id.md`, path: '/v1/time_off/requests/{id}', params: id, result: { data: request } },
  },
});
