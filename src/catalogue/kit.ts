import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathInt, queryStr } from '../catalogue-helpers.js';
const subscriber = { id: 'integer', 'first_name?': 'string', email_address: 'string', state: 'string', created_at: 'string', 'fields?': 'unknown' } as const;
const broadcast = { id: 'integer', 'subject?': 'string', 'public?': 'boolean', 'published_at?': 'string', 'send_at?': 'string', 'public_url?': 'string', 'created_at?': 'string', 'status?': 'string' } as const;
const id = { id: pathInt } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '500 by default, at most 1000.' } } as const;
const written = { first_name: bodyStr, fields: { in: 'body', type: 'unknown', description: 'Custom field values keyed by each custom field\'s key.' } } as const;
const ref = 'https://developers.kit.com/api-reference';
export const kit = defineProvider({
  id: 'kit', name: 'Kit', docs: 'https://developers.kit.com/api-reference/authentication', categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'V4 API key', secret: true, help: 'For your own Kit account, from the Developer tab of your account settings: Kit supports no app that relies on API keys, and an app for other creators connects with the OAuth 2 sign-in. The account\'s plan must be eligible for the API.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.kit.com/v4/oauth/authorize', tokenUrl: 'https://api.kit.com/v4/oauth/token', json: true, authorizeParams: { response_type: 'code' }, help: 'Your Kit plan must be one that can install apps.' }, { kind: 'key', send: { header: 'x-kit-api-key' } }],
  scopes: { default: [] },
  revoke: { client: { url: 'https://api.kit.com/v4/oauth/revoke', token: 'access', body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } },
  http: { baseUrl: 'https://api.kit.com/v4', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/account' }, id: 'account.id', name: ['account.name', 'user.email'] },
  webhook: { kind: 'hmac', header: 'x-kit-signature', part: 'v1', timestamp: { part: 't' }, signed: '{timestamp}.{body}', deliveryId: { each: 'events', body: ['id'] } },
  paging: { cursor: { kind: 'cursor', next: 'pagination.end_cursor', more: 'pagination.has_next_page', send: { query: 'after' } } },
  operations: {
    'tags.list': { docs: `${ref}/tags/list-tags`, path: '/tags', paging: 'cursor', records: 'tags', params: perPage, result: { tags: [{ id: 'integer', name: 'string', created_at: 'string' }] } },
    'subscribers.list': { docs: `${ref}/subscribers/list-subscribers`, path: '/subscribers', paging: 'cursor', records: 'subscribers', params: { email_address: queryStr, status: { in: 'query', type: 'string', enum: ['active', 'inactive', 'bounced', 'complained', 'cancelled', 'all'], description: 'active by default.' }, ...perPage }, result: { subscribers: [subscriber] } },
    'subscribers.get': { docs: `${ref}/subscribers/get-a-subscriber`, path: '/subscribers/{id}', notFound: 'null', params: id, result: { subscriber } },
    'subscribers.create': { docs: `${ref}/subscribers/create-a-subscriber`, method: 'POST', path: '/subscribers', kind: 'write', params: { email_address: bodyReq, ...written, state: { in: 'body', type: 'string', enum: ['active', 'inactive', 'cancelled', 'bounced'], description: 'The state a new subscriber is created in, active by default; complained is not offered. An existing subscriber\'s state is not changed: "Updating the subscriber state with this endpoint is not supported".' } }, result: { subscriber } },
    'subscribers.update': { docs: `${ref}/subscribers/update-a-subscriber`, method: 'PUT', path: '/subscribers/{id}', params: { ...id, email_address: bodyReq, ...written }, result: { subscriber } },
    'broadcasts.list': { docs: `${ref}/broadcasts/list-broadcasts`, path: '/broadcasts', paging: 'cursor', records: 'broadcasts', params: { status: { in: 'query', type: 'string', enum: ['draft', 'scheduled', 'sending', 'completed', 'aborted'] }, ...perPage }, result: { broadcasts: [broadcast] } },
    'broadcasts.get': { docs: `${ref}/broadcasts/get-a-broadcast`, path: '/broadcasts/{id}', notFound: 'null', params: id, result: { broadcast } },
  },
});
