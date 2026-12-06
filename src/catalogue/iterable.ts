import { defineProvider } from '../catalogue.js';
import { bodyBool, bodyReq, bodyStr, pathInt } from '../catalogue-helpers.js';
const spec = 'https://api.iterable.com/api-docs';
const hosts = ['api.iterable.com', 'api.eu.iterable.com'] as const;
const campaign = { id: 'number', 'name?': 'string', 'campaignState?': 'string', 'type?': 'string', 'messageMedium?': 'string', 'createdAt?': 'integer', 'updatedAt?': 'integer', 'startAt?': 'integer' } as const;
const user = { email: bodyStr, userId: bodyStr } as const;
const answer = { code: 'string', msg: 'string' } as const;
export const iterable = defineProvider({
  id: 'iterable', name: 'Iterable', docs: 'https://api.iterable.com/api/docs', categories: ['marketing'],
  fields: [{ name: 'apiHost', title: 'Data center', choices: hosts, default: 'api.iterable.com', help: 'Where the project is hosted: api.iterable.com in the US, api.eu.iterable.com in the EU.' }, { name: 'apiKey', title: 'API key', secret: true, help: 'A Server-side API key of the project (a Read-only key reads lists and campaigns but cannot get or write users), not a key that requires a JWT Authorization header. The key reads the project\'s lists to sign in.' }],
  auth: [{ kind: 'key', send: { header: 'api-key' } }],
  http: { baseUrl: 'https://{apiHost}', host: hosts, retry: { wait: { path: 'params.rateLimitReset', unit: 's' } } },
  errors: { detail: 'code' },
  identify: { request: { path: '/api/lists' } },
  webhook: { kind: 'token', header: 'authorization' },
  paging: { campaigns: { kind: 'page', send: { query: 'page' }, list: 'campaigns' } },
  operations: {
    'lists.list': { docs: spec, path: '/api/lists', result: { lists: [{ id: 'integer', 'name?': 'string', 'listType?': 'string', 'description?': 'string', 'createdAt?': 'integer' }] } },
    'users.get': { docs: spec, path: '/api/users/{email}', params: { email: { in: 'path', type: 'string', required: true, description: 'The user\'s email address.' } }, result: { 'user?': { email: 'string', 'userId?': 'string', 'dataFields?': 'unknown' } } },
    'users.create': { docs: spec, method: 'POST', kind: 'write', path: '/api/users/update', anyOf: [['email'], ['userId']], params: { ...user, dataFields: { in: 'body', type: 'unknown', description: 'The data stored on the user profile; merged, so missing fields are kept.' }, mergeNestedObjects: bodyBool, preferUserId: { in: 'body', type: 'boolean', description: 'Creates a user whose new userId the request names (email-based projects).' } }, result: answer },
    'subscriptions.create': { docs: spec, method: 'POST', kind: 'write', path: '/api/lists/subscribe', params: { listId: { in: 'body', type: 'integer', required: true }, subscribers: { in: 'body', type: [{ 'email?': 'string', 'userId?': 'string', 'dataFields?': 'unknown' }], required: true, description: 'Each subscriber names an email or a userId, as the project identifies users; no page says whether this re-subscribes a person who unsubscribed.' }, updateExistingUsersOnly: { in: 'body', type: 'boolean', description: 'true skips users who do not exist yet (userID-based and hybrid projects).' } }, result: { successCount: 'integer', failCount: 'integer' } },
    'events.create': { docs: spec, method: 'POST', kind: 'write', path: '/api/events/track', anyOf: [['email'], ['userId']], params: { eventName: bodyReq, ...user, dataFields: { in: 'body', type: 'unknown' }, createdAt: { in: 'body', type: 'integer', description: 'When the event happened, a Unix timestamp; the time received by default.' }, id: { in: 'body', type: 'string', description: 'An event of that id is updated.' } }, result: answer },
    'campaigns.list': { docs: spec, path: '/api/campaigns', paging: 'campaigns', records: 'campaigns', params: { pageSize: { in: 'query', type: 'integer', required: true, description: 'Campaigns a page, at most 1000. It turns paging on: a project may answer every campaign without it.' }, sort: { in: 'query', type: 'string', description: 'id, name, createdAt, updatedAt or startAt, - first for descending.' } }, result: { campaigns: [campaign] } },
    'campaigns.get': { docs: spec, path: '/api/campaigns/{id}', notFound: 'null', params: { id: pathInt }, result: campaign },
    'campaigns.create': { docs: spec, method: 'POST', kind: 'write', path: '/api/campaigns/create', params: { name: bodyReq, templateId: { in: 'body', type: 'number', required: true, description: 'The campaign gets a copy of this template.' }, listIds: { in: 'body', type: ['integer'], required: true, description: 'The lists the campaign is for (a blast campaign).' }, scheduleSend: { in: 'body', type: false, required: true, description: 'false: the campaign is created without being scheduled.' }, suppressionListIds: { in: 'body', type: ['integer'], description: 'Global suppression lists are not added on their own.' } }, result: { campaignId: 'number' } },
  },
});
