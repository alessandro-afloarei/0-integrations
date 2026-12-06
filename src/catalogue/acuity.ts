import { defineProvider } from '../catalogue.js';
import { bodyInt, bodyReq, bodyStr, pathInt, queryBool, queryInt, queryStr } from '../catalogue-helpers.js';
const appointment = { id: 'integer', 'datetime?': 'string', 'endTime?': 'string', 'type?': 'string', 'appointmentTypeID?': 'integer', 'calendarID?': 'integer', 'email?': 'string', 'confirmationPage?': 'string' } as const;
const ref = 'https://developers.acuityscheduling.com/reference';
export const acuity = defineProvider({
  id: 'acuity', name: 'Acuity Scheduling', docs: 'https://developers.acuityscheduling.com/docs/oauth2', categories: ['calendar'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://acuityscheduling.com/oauth2/authorize', tokenUrl: 'https://acuityscheduling.com/oauth2/token', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { basic: ['{userId}', '{apiKey}'] }, fields: [{ name: 'userId', title: 'User ID', help: 'Your numeric User ID, under Integrations in Acuity.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'Under Integrations in Acuity: for one Acuity account. An app that many Acuity users connect to uses the OAuth 2 sign-in, as Acuity recommends.' }] }],
  scopes: { default: ['api-v1'] },
  revoke: { client: { url: 'https://acuityscheduling.com/oauth2/disconnect', token: 'access', body: { access_token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } },
  http: { baseUrl: 'https://acuityscheduling.com/api/v1', retry: { defaultWaitMs: 1000 } },
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  errors: { detail: 'error' },
  webhook: { kind: 'hmac', header: 'x-acuity-signature', encoding: 'base64' },
  operations: {
    'appointmentTypes.list': { docs: `${ref}/appointment-types`, path: '/appointment-types', params: { includeDeleted: queryBool }, result: [{ id: 'integer', 'name?': 'string', 'active?': 'string', 'duration?': 'integer', 'type?': 'string', 'private?': 'boolean', 'category?': 'string', 'calendarIDs?': ['integer'] }] },
    'appointments.list': { docs: `${ref}/get-appointments`, path: '/appointments', params: { max: { in: 'query', type: 'integer', description: 'The most appointments answered: 100 by default (one answer, unpaged).' }, minDate: queryStr, maxDate: queryStr, calendarID: queryInt, appointmentTypeID: queryInt, canceled: { in: 'query', type: 'boolean', description: 'Canceled appointments only; left out by default.' } }, result: [appointment] },
    'appointments.get': { docs: `${ref}/get-appointments-id`, path: '/appointments/{id}', notFound: 'null', params: { id: pathInt }, result: appointment },
    'appointments.create': { docs: `${ref}/post-appointments`, method: 'POST', path: '/appointments', kind: 'write', params: { datetime: bodyReq, appointmentTypeID: { in: 'body', type: 'integer', required: true }, firstName: bodyReq, lastName: bodyReq, email: bodyReq, calendarID: bodyInt, phone: bodyStr, timezone: bodyStr, certificate: bodyStr, fields: { in: 'body', type: ['unknown'] }, noEmail: { in: 'query', type: 'boolean', description: 'true sends no confirmation email or SMS.' } }, result: appointment },
  },
});
