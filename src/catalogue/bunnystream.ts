import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://bunny.net/docs/api-reference/stream';
const video = { guid: 'string', 'title?': 'string', 'dateUploaded?': 'string', 'length?': 'integer', 'status?': 'integer', 'storageSize?': 'integer', 'collectionId?': 'string', 'isPublic?': 'boolean' } as const;
const collection = { 'guid?': 'string', 'name?': 'string', 'videoCount?': 'integer', 'totalSize?': 'integer', 'videoLibraryId?': 'integer' } as const;
const pageSize = { itemsPerPage: { in: 'query', type: 'integer', description: '100 by default.' } } as const;
export const bunnystream = defineProvider({
  id: 'bunnystream', name: 'Bunny Stream', docs: 'https://bunny.net/docs/stream/authentication', categories: ['storage'],
  fields: [{ name: 'libraryId', title: 'Library ID', help: 'The video library\'s ID, a number, under Stream > your library > API.' }, { name: 'apiKey', title: 'Stream API key', secret: true, help: 'The library\'s Stream API key, under Stream > your library > API: each library has its own. The library\'s Read-Only API key is enough to list and read its videos and collections; making a collection needs the Stream API key, which can also update and delete every video.' }],
  auth: [{ kind: 'key', send: { header: 'accesskey', value: '{apiKey}' } }],
  http: { baseUrl: 'https://video.bunnycdn.com/library/{libraryId}' },
  identify: { request: { path: '/videos', query: { itemsPerPage: '1' } } },
  webhook: { kind: 'hmac', header: 'x-bunnystream-signature', deliveryId: { body: ['EventId'] } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { entries: 'totalItems' } } },
  operations: {
    'videos.list': { docs: `${ref}/manage-videos/list-videos`, path: '/videos', paging: 'page', records: 'items', params: { ...pageSize, collection: { in: 'query', type: 'string', description: 'A collection\'s ID: only its videos.' } }, result: { 'items?': [video] } },
    'videos.get': { docs: `${ref}/manage-videos/get-video`, path: '/videos/{videoId}', params: { videoId: pathStr }, result: video },
    'collections.list': { docs: `${ref}/manage-collections/get-collection-list`, path: '/collections', paging: 'page', records: 'items', params: pageSize, result: { 'items?': [collection] } },
    'collections.create': { docs: `${ref}/manage-collections/create-collection`, method: 'POST', kind: 'write', path: '/collections', params: { name: { in: 'body', type: 'string', required: true, description: "The collection's name, up to 255 characters." } }, result: collection },
  },
});
