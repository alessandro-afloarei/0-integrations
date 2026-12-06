import { defineProvider } from '../catalogue.js';
import { bodyStr } from '../catalogue-helpers.js';
const subscriber = { id: 'string', 'email?': 'string', 'status?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'source?': 'string', 'segments?': [{ 'id?': 'string', 'name?': 'string' }], 'created_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const ref = 'https://developers.flodesk.com/#tag';
export const flodesk = defineProvider({
  id: 'flodesk', name: 'Flodesk', docs: 'https://developers.flodesk.com/#section/Authentication', categories: ['marketing'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.flodesk.com/oauth2/authorize', tokenUrl: 'https://api.flodesk.com/oauth2/token', clientAuth: 'basic', authorizeParams: { response_type: 'code' }, help: 'Flodesk issues this app\'s client once it accepts the app as a partner integration. Approving gives the app full access to all API resources of your Flodesk account (its one scope, all).' }, { kind: 'key', send: { basic: ['{apiKey}', ''] }, fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Flodesk account: Flodesk requires OAuth 2 of a partner integration that other members authorize. Create it under My Account, Integrations, API keys, on a paid plan; it is shown once and grants full access to your Flodesk account.' }], identify: { request: { path: '/segments', query: { per_page: '1' } } } }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.flodesk.com/v1', bases: { oauth2: 'https://api.flodesk.com/oauth2' }, retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/userinfo', base: 'oauth2' }, id: 'id', name: ['full_name', 'email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data' } },
  operations: {
    'segments.list': { docs: `${ref}/segment/operation/listSegments`, path: '/segments', paging: 'page', records: 'data', params: perPage, result: { data: [{ id: 'string', 'name?': 'string', 'segment_type?': 'string', 'total_active_subscribers?': 'integer', 'color?': 'string', 'created_at?': 'string' }] } },
    'subscribers.list': { docs: `${ref}/subscriber/operation/listSubscribers`, path: '/subscribers', paging: 'page', records: 'data', params: { ...perPage, status: { in: 'query', type: 'string', enum: ['active', 'unsubscribed', 'unconfirmed', 'bounced', 'complained', 'cleaned', 'archived'] }, segment_id: { in: 'query', type: 'string', description: 'Only subscribers added to this segment.' } }, result: { data: [subscriber] } },
    'subscribers.get': { docs: `${ref}/subscriber/operation/retrieveSubscriber`, path: '/subscribers/{id_or_email}', notFound: 'null', params: { id_or_email: { in: 'path', type: 'string', required: true, description: 'The subscriber\'s id or email address.' } }, result: subscriber },
    'subscribers.create': { docs: `${ref}/subscriber/operation/createOrUpdateSubscriber`, method: 'POST', path: '/subscribers', kind: 'write', anyOf: [['email'], ['id']], params: { email: bodyStr, id: bodyStr, first_name: bodyStr, last_name: bodyStr, custom_fields: { in: 'body', type: 'unknown', description: 'Text values keyed by each custom field\'s key.' }, double_optin: { in: 'body', type: false, description: 'Fixed to false: "Whether or not to require the subscriber to confirm subscription via email".' } }, result: subscriber },
  },
});
