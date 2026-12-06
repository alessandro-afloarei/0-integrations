import { defineProvider } from '../catalogue.js';
import { bodyReq, pathStr, queryInt, queryStr } from '../catalogue-helpers.js';
const card = { id: 'string', preferredPhrase: 'string', 'verificationState?': 'string', 'collection?': { 'id?': 'string' }, 'lastModified?': 'string', 'content?': 'string', 'shareStatus?': 'string', 'tags?': ['unknown'] } as const;
const fields = { preferredPhrase: bodyReq, content: bodyReq, shareStatus: { in: 'body', type: 'string', enum: ['PRIVATE', 'TEAM', 'PUBLIC'] } } as const;
const reference = 'https://developer.getguru.com/reference';
export const guru = defineProvider({
  id: 'guru', name: 'Guru', docs: 'https://developer.getguru.com/docs/getting-started', categories: ['docs'],
  fields: [{ name: 'username', title: 'Guru username' }, { name: 'userToken', title: 'User token', secret: true, help: 'A user token (a collection token is read-only): under Manage, then Apps & Integrations, then API Access, choose Generate User Token. Only an Admin, or a role with Manage Apps & Integrations, can make one; it does what its user can.' }],
  auth: [{ kind: 'key', send: { basic: ['{username}', '{userToken}'] } }],
  http: { baseUrl: 'https://api.getguru.com/api/v1' },
  identify: { request: { path: '/whoami' }, id: 'user.id', name: 'user.email' },
  operations: {
    'cards.search': { docs: `${reference}/getv1searchquerysearch`, path: '/search/query', params: { q: queryStr, maxResults: queryInt }, result: [card] },
    'cards.get': { docs: `${reference}/getv1cardsgetextendedfact`, path: '/cards/{cardId}/extended', notFound: 'null', params: { cardId: pathStr }, result: card },
    'cards.create': { docs: `${reference}/postv1cardscreateextendedfact`, method: 'POST', path: '/cards/extended', params: { ...fields, collection: { in: 'body', type: { id: 'string' } } }, result: card },
    'cards.update': { docs: `${reference}/putv1cardsupdateextendedfact`, method: 'PUT', path: '/cards/{cardId}/extended', params: { cardId: pathStr, ...fields, tags: { in: 'body', type: ['unknown'] } }, result: card },
    'collections.list': { docs: `${reference}/getv1collectionsgetcollections`, path: '/collections', result: [{ id: 'string', 'name?': 'string', 'slug?': 'string', 'dateCreated?': 'string' }] },
  },
});
