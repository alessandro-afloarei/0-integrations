import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const survey = { id: 'string', 'title?': 'string', 'nickname?': 'string', 'href?': 'string' } as const;
const perPage = { in: 'query', type: 'integer', description: 'Resources a page, at most 1000 unless otherwise specified.' } as const;
const hosts = ['api.surveymonkey.com', 'api.eu.surveymonkey.com', 'api.surveymonkey.ca'] as const;
const reference = 'https://api.surveymonkey.com/v3/docs';
export const surveymonkey = defineProvider({
  id: 'surveymonkey', name: 'SurveyMonkey', docs: reference, categories: ['marketing'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.surveymonkey.com/oauth/authorize', tokenUrl: 'https://api.surveymonkey.com/oauth/token', authorizeParams: { response_type: 'code' } }],
  scopes: { default: [] },
  save: { accessUrl: 'tokenAnswer.access_url' },
  http: { baseUrl: 'https://{accessUrl}/v3', host: hosts, retry: {}, rateLimit: { when: [{ status: 429, header: 'x-ratelimit-app-global-day-remaining', equals: '0', wait: { header: 'x-ratelimit-app-global-day-reset', unit: 's' } }, { status: 429, header: 'x-ratelimit-app-global-minute-remaining', equals: '0', wait: { header: 'x-ratelimit-app-global-minute-reset', unit: 's' } }] } },
  errors: { detail: 'error.id', revoked: ['1013'] },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['username', 'email'] },
  webhook: { kind: 'hmac', header: 'sm-signature', hash: 'sha1', encoding: 'base64', deliveryId: { body: ['event_id'] } },
  paging: { next: { kind: 'nextUrl', next: 'links.next' } },
  operations: {
    'surveys.list': { docs: `${reference}#api-endpoints-get-surveys`, path: '/surveys', paging: 'next', records: 'data', params: { per_page: perPage }, result: { data: [survey] } },
    'surveys.get': { docs: `${reference}#api-endpoints-get-surveys-id-`, path: '/surveys/{id}', notFound: 'null', params: { id: pathStr }, result: { ...survey, 'date_created?': 'string', 'date_modified?': 'string', 'response_count?': 'integer' } },
    'responses.list': { docs: `${reference}#api-endpoints-get-surveys-survey_id-responses`, path: '/surveys/{survey_id}/responses', paging: 'next', records: 'data', params: { survey_id: pathStr, per_page: perPage }, result: { data: [{ id: 'string', 'href?': 'string' }] } },
    'responses.get': { docs: `${reference}#api-endpoints-get-surveys-survey_id-responses-response_id-`, path: '/surveys/{survey_id}/responses/{response_id}', notFound: 'null', params: { survey_id: pathStr, response_id: pathStr }, result: { id: 'string', 'survey_id?': 'string', 'collector_id?': 'string', 'date_created?': 'string', 'href?': 'string', 'pages?': 'unknown' } },
  },
});
