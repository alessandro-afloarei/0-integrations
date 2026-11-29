import { defineProvider } from '../catalogue.js';

/** Workleap: an organization's API key in `workleap-subscription-key`, for the Workleap API and the Officevibe API on
 * one host. It also reads users' personal emails and phone numbers, private GoodVibes and survey feedback; the entry
 * declares none: https://help.workleap.com/en/articles/12831962-manage-api-keys */
const meta = { created: 'string', 'lastModified?': 'string' } as const;
const user = { id: 'string', meta, name: { 'givenName?': 'string', 'familyName?': 'string' }, 'displayName?': 'string',
  'userName?': 'string', 'title?': 'string', 'active?': 'boolean' } as const;
const person = { userId: 'string', displayName: 'string' } as const;
const search = { searchTerm: { in: 'body', type: 'string' },
  pageSize: { in: 'body', type: 'integer', description: '20 by default.' } } as const;
const ref = 'https://docs.api.workleap.com/reference';

export const workleap = defineProvider({
  id: 'workleap', name: 'Workleap', docs: 'https://docs.api.workleap.com/docs/getting-started.md',
  categories: ['hr'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'An administrator creates it in Settings, then API: Global scope, so it reaches both APIs; Read only is enough.' }],
  auth: [{ kind: 'key', send: { header: 'workleap-subscription-key' } }],
  http: { baseUrl: 'https://api.workleap.com' },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/public/attributes' } },
  paging: {
    search: { kind: 'cursor', next: 'nextContinuationToken', send: { body: 'continuationToken' } },
    feed: { kind: 'cursor', next: 'metadata.continuationToken', send: { query: 'continuationToken' } },
  },
  operations: {
    'users.search': { docs: `${ref}/searchusers-1.md`, method: 'POST', kind: 'read', path: '/public/users/search',
      paging: 'search', records: 'value', params: search, result: { value: [user] } },
    'users.get': { docs: `${ref}/getuser-1.md`, path: '/public/users/{userId}', notFound: 'null',
      params: { userId: { in: 'path', type: 'string', required: true } }, result: user },
    'groups.search': { docs: `${ref}/searchgroups-1.md`, method: 'POST', kind: 'read', path: '/public/groups/search',
      paging: 'search', records: 'value', params: search,
      result: { value: [{ id: 'string', meta, 'displayName?': 'string' }] } },
    // Only public GoodVibes, the ones the whole company sees.
    'goodVibes.list': { docs: `${ref}/getgoodvibes.md`, path: '/officevibe/goodvibes', paging: 'feed', records: 'data',
      params: { isPublic: { in: 'query', type: true, required: true, description: 'Always true: public GoodVibes.' },
        groupId: { in: 'query', type: 'string' }, senderUserId: { in: 'query', type: 'string' },
        recipientUserId: { in: 'query', type: 'string' }, fromDate: { in: 'query', type: 'string' },
        toDate: { in: 'query', type: 'string' }, pageSize: { in: 'query', type: 'integer', description: '30 by default.' } },
      result: { data: [{ goodVibeId: 'string', 'collectionId?': 'string', message: 'string', senderUser: person,
        recipients: [person], creationDate: 'string', isPublic: 'boolean', replyCount: 'integer' }] } },
  },
});
