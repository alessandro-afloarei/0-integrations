import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr, queryInt } from '../catalogue-helpers.js';
const page = { id: 'string', name: 'string', browserLink: 'string', 'parent?': { id: 'string' }, 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const reference = 'https://docs.superhuman.com/developers/apis/v1';
export const coda = defineProvider({
  id: 'coda', name: 'Superhuman Docs (formerly Coda)', docs: `${reference}#operation/whoami`, categories: ['docs'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'From My account; it is shown once. Make it with no restriction, so it can do what you can: a token restricted to a doc can call only that doc (it cannot list docs), and a read-only one cannot write. Creating a page needs a Doc Maker in the workspace.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://coda.io/apis/v1', retry: { defaultWaitMs: 6000 } },
  identify: { request: { path: '/whoami' }, id: 'loginId', name: ['name', 'loginId'] },
  paging: { cursor: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'pages.list': { docs: `${reference}#operation/listPages`, path: '/docs/{docId}/pages', paging: 'cursor', records: 'items', params: { docId: pathStr, limit: queryInt }, result: { items: [page] } },
    'pages.get': { docs: `${reference}#operation/getPage`, path: '/docs/{docId}/pages/{pageIdOrName}', notFound: 'null', params: { docId: pathStr, pageIdOrName: pathStr }, result: page },
    'pages.create': { docs: `${reference}#operation/createPage`, method: 'POST', path: '/docs/{docId}/pages', params: { docId: pathStr, name: bodyStr, parentPageId: bodyStr, pageContent: { in: 'body', type: 'unknown' } } },
    'pages.update': { docs: `${reference}#operation/updatePage`, method: 'PUT', path: '/docs/{docId}/pages/{pageIdOrName}', params: { docId: pathStr, pageIdOrName: pathStr, name: bodyStr, contentUpdate: { in: 'body', type: 'unknown' } } },
    'docs.list': { docs: `${reference}#operation/listDocs`, path: '/docs', paging: 'cursor', records: 'items', params: { limit: queryInt }, result: { items: [{ id: 'string', name: 'string', browserLink: 'string', folder: { id: 'string' }, createdAt: 'string', updatedAt: 'string' }] } },
  },
});
