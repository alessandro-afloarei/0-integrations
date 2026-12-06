import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const meta = { created: 'string', 'lastModified?': 'string' } as const;
const user = { id: 'string', meta, name: { 'givenName?': 'string', 'familyName?': 'string' }, 'displayName?': 'string', 'userName?': 'string', 'title?': 'string', 'active?': 'boolean' } as const;
const person = { userId: 'string', displayName: 'string' } as const;
const search = { searchTerm: bodyStr, pageSize: { in: 'body', type: 'integer', description: '20 by default.' } } as const;
const ref = 'https://docs.api.workleap.com/reference';
export const workleap = defineProvider({
  id: 'workleap', name: 'Workleap', docs: 'https://docs.api.workleap.com/docs/getting-started.md', categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'An administrator creates it in Settings, then API: Global scope, so it reaches both APIs.' }],
  auth: [{ kind: 'key', send: { header: 'workleap-subscription-key' } }],
  http: { baseUrl: 'https://api.workleap.com' },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/public/attributes' } },
  paging: { search: { kind: 'cursor', next: 'nextContinuationToken', send: { body: 'continuationToken' } }, feed: { kind: 'cursor', next: 'metadata.continuationToken', send: { query: 'continuationToken' } } },
  operations: {
    'users.list': { docs: `${ref}/searchusers-1.md`, method: 'POST', kind: 'read', path: '/public/users/search', paging: 'search', records: 'value', params: search, result: { value: [user] } },
    'users.get': { docs: `${ref}/getuser-1.md`, path: '/public/users/{userId}', notFound: 'null', params: { userId: pathStr }, result: user },
    'groups.list': { docs: `${ref}/searchgroups-1.md`, method: 'POST', kind: 'read', path: '/public/groups/search', paging: 'search', records: 'value', params: search, result: { value: [{ id: 'string', meta, 'displayName?': 'string' }] } },
    'goodVibes.list': { docs: `${ref}/getgoodvibes.md`, path: '/officevibe/goodvibes', paging: 'feed', records: 'data', params: { isPublic: { in: 'query', type: true, required: true, description: 'Always true: public GoodVibes.' }, groupId: queryStr, senderUserId: queryStr, recipientUserId: queryStr, fromDate: queryStr, toDate: queryStr, pageSize: { in: 'query', type: 'integer', description: '30 by default.' } }, result: { data: [{ goodVibeId: 'string', 'collectionId?': 'string', message: 'string', senderUser: person, recipients: [person], creationDate: 'string', isPublic: 'boolean', replyCount: 'integer' }] } },
  },
});
