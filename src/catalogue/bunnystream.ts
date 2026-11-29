import { defineProvider } from '../catalogue.js';

/** Bunny Stream: a video library's Stream API key on the `AccessKey` header. It reaches that whole library, its deletes
 * and updates included; identify checks it on the video list. A video's thumbnail file name, captions, chapters and
 * play data, and a collection's preview video ids and image URLs, are left out. Webhooks are signed with the library's
 * Read-Only API key, which the app stores as the secret: https://bunny.net/docs/stream/webhooks */
const ref = 'https://bunny.net/docs/api-reference/stream';
const video = { guid: 'string', 'title?': 'string', 'dateUploaded?': 'string', 'length?': 'integer', 'status?': 'integer',
  'storageSize?': 'integer', 'collectionId?': 'string', 'isPublic?': 'boolean' } as const;
const collection = { 'guid?': 'string', 'name?': 'string', 'videoCount?': 'integer', 'totalSize?': 'integer',
  'videoLibraryId?': 'integer' } as const;
const pageSize = { itemsPerPage: { in: 'query', type: 'integer', description: '100 by default.' } } as const;

export const bunnystream = defineProvider({
  id: 'bunnystream', name: 'Bunny Stream', docs: 'https://bunny.net/docs/stream/authentication',
  categories: ['storage'],
  fields: [{ name: 'libraryId', title: 'Library ID', help: 'The video library\'s ID, a number, under Stream > your library > API.' },
    { name: 'apiKey', title: 'Stream API key', secret: true,
      help: 'The library\'s Stream API key, under Stream > your library > API: each library has its own. It reaches every video and collection of that library, and can also delete them.' }],
  auth: [{ kind: 'key', send: { header: 'accesskey', value: '{apiKey}' } }],
  http: { baseUrl: 'https://video.bunnycdn.com/library/{libraryId}' },
  identify: { request: { path: '/videos', query: { itemsPerPage: '1' } } },
  webhook: { kind: 'hmac', header: 'x-bunnystream-signature', deliveryId: { body: ['EventId'] } },
  // Pages are counted from 1, `page` 1 by default; `totalItems` counts every record, and `items` may be null.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items', total: { entries: 'totalItems' } } },
  operations: {
    'videos.list': { docs: `${ref}/manage-videos/list-videos`, path: '/videos', paging: 'page', records: 'items',
      params: { ...pageSize, collection: { in: 'query', type: 'string', description: 'A collection\'s ID: only its videos.' } },
      result: { 'items?': [video] } },
    'videos.get': { docs: `${ref}/manage-videos/get-video`, path: '/videos/{videoId}',
      params: { videoId: { in: 'path', type: 'string', required: true } }, result: video },
    'collections.list': { docs: `${ref}/manage-collections/get-collection-list`, path: '/collections', paging: 'page',
      records: 'items', params: pageSize, result: { 'items?': [collection] } },
    // Adds a collection, a folder of the library that is never public; what a name already in use does is not stated.
    'collections.create': { docs: `${ref}/manage-collections/create-collection`, method: 'POST', kind: 'write',
      path: '/collections', params: { name: { in: 'body', type: 'string', description: "The collection's name." } },
      result: collection },
  },
});
