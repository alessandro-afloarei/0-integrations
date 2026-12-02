import { defineProvider } from '../catalogue.js';

/** Exact Officient: OAuth 2 (an admin makes the client app on the developer page; Officient verifies it before it
 * connects other accounts), then a temporary token for your own account. The scopes are the app's, chosen on that page:
 * basics:read and calendar:read cover the entry. personal.info:read reads national numbers, IBANs, birthdates and home
 * addresses, and the wage scopes pay; ask neither. 30 calls in 5 s: https://apidocs.officient.io/docs/rate-limiting */
const ref = 'https://apidocs.officient.io/reference';

export const officient = defineProvider({
  id: 'officient', name: 'Exact Officient', docs: 'https://apidocs.officient.io/docs/getting-started',
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true,
    help: 'For your own account: a temporary access token an admin generates for a client app on the developer page. An app for other accounts uses the OAuth 2 sign-in.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.officient.io/authorize', tokenUrl: 'https://api.officient.io/1.0/token', json: true,
    authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call: https://apidocs.officient.io/docs/getting-started
  http: { baseUrl: 'https://api.officient.io/1.0', retry: { defaultWaitMs: 5_000 } },
  identify: { request: { path: '/account' }, id: 'data.company_id', name: 'data.company_name' },
  // Pages count from 0, the first sent as none: https://apidocs.officient.io/docs/input-parameters
  paging: { pages: { kind: 'page', send: { query: 'page' }, list: 'data', zeroBased: true } },
  operations: {
    'people.list': { docs: `${ref}/list-people`, path: '/people/list', paging: 'pages', records: 'data',
      params: { include_archived: { in: 'query', type: 'integer', description: '1 includes archived people; 0 by default.' } },
      result: { data: [{ id: 'integer', 'name?': 'string', 'email?': 'string', 'role_name?': 'string', 'archived?': 'integer' }] } },
    'teams.list': { docs: `${ref}/list-teams`, path: '/teams/list', result: { data: [{ id: 'integer', 'name?': 'string' }] } },
    'calendarRequests.list': { docs: `${ref}/list-days-off-requests`, path: '/calendar/requests/list', paging: 'pages', records: 'data',
      params: { status: { in: 'query', type: 'string', enum: ['all', 'pending', 'closed'], description: '`all` by default.' } },
      result: { data: [{ id: 'integer', 'status?': 'string' }] } },
    'calendarRequests.get': { docs: `${ref}/calendar-request-detail`, path: '/calendar/requests/{request_id}/detail',
      params: { request_id: { in: 'path', type: 'integer', required: true } },
      result: { data: { id: 'integer', 'status?': 'string',
        'events?': [{ 'id?': 'integer', 'date?': 'string', 'outcome?': 'string' }] } } },
    'eventTypes.list': { docs: `${ref}/event-types`, path: '/calendar/events/types/{year}',
      params: { year: { in: 'path', type: 'integer', required: true, description: 'The year the types are returned for.' } },
      result: { data: [{ id: 'integer', 'name?': 'string', 'alias?': 'string', 'active?': 'integer', 'interpretation?': 'string' }] } },
  },
});
