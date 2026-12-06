import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const note = { id: 'string', title: 'string', url: 'string', 'parentNoteId?': 'string', 'archivedAt?': 'string', 'reviewState?': 'string', createdAt: 'string', updatedAt: 'string' } as const;
const reference = 'https://developers.slite.com/reference';
export const slite = defineProvider({
  id: 'slite', name: 'Slite', docs: 'https://developers.slite.com/docs/getting-started', categories: ['docs'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Make it under Settings, then API, with Create a new key; it is shown once. It reaches all your content.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.slite.com/v1', retry: {} },
  identify: { request: { path: '/me' }, id: 'email', name: ['displayName', 'email'] },
  errors: { detail: 'id' },
  paging: { cursor: { kind: 'cursor', next: 'nextCursor', more: 'hasNextPage', send: { query: 'cursor' } } },
  operations: {
    'notes.list': { docs: `${reference}/listnotes`, path: '/notes', paging: 'cursor', records: 'notes', params: { parentNoteId: queryStr }, result: { notes: [note] } },
    'notes.get': { docs: `${reference}/getnotebyid`, path: '/notes/{noteId}', params: { noteId: pathStr }, result: note },
    'notes.create': { docs: `${reference}/createnote`, method: 'POST', path: '/notes', params: { title: bodyReq, parentNoteId: bodyStr, markdown: bodyStr }, result: note },
    'notes.update': { docs: `${reference}/updatenote`, method: 'PUT', path: '/notes/{noteId}', params: { noteId: pathStr, title: bodyStr, markdown: bodyStr }, result: note },
  },
});
