import { defineProvider } from '../catalogue.js';

/** api.video: a project's API key as HTTP Basic's username, empty password, on the production host (a paid plan); it
 * reaches every video of the project, its deletes too. A video's `assets` (player, HLS, thumbnail and MP4 URLs, each
 * read of a private one minting a token) and `source` are left out. The terms bar "(iii) make the Services available
 * to anyone else than You, especially by sharing your Login Credentials": https://api.video/terms-and-conditions/ */
const ref = 'https://docs.api.video/reference/api/Videos';
const video = { videoId: 'string', 'title?': 'string', 'description?': 'string', 'public?': 'boolean', 'createdAt?': 'string',
  'updatedAt?': 'string', 'publishedAt?': 'string' } as const;

export const apivideo = defineProvider({
  id: 'apivideo', name: 'api.video', docs: 'https://docs.api.video/reference/authentication-guide',
  categories: ['storage'],
  fields: [{ name: 'apiKey', title: 'Production API key', secret: true,
    help: 'For your own account: the project\'s Production API key, under API Keys in the dashboard (a Production key needs a paid plan). It reaches every video of the project, and can also delete them.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  // Every answer carries the minute's limit; a 429 states its wait in `X-RateLimit-Retry-After`, in seconds.
  http: { baseUrl: 'https://ws.api.video', retry: { wait: { header: 'x-ratelimit-retry-after', unit: 's' } } },
  identify: { request: { path: '/videos', query: { pageSize: '10' } } },
  // The secret is the webhook subscription's signature secret; no delivery id is declared: the one id header names the
  // subscription: https://docs.api.video/reference/create-and-manage-webhooks
  webhook: { kind: 'hmac', header: 'x-api-video-signature' },
  // Pages are counted from 1 on `currentPage`, 1 by default.
  paging: { page: { kind: 'page', send: { query: 'currentPage' }, list: 'data' } },
  operations: {
    'videos.list': { docs: ref, path: '/videos', paging: 'page', records: 'data',
      params: { pageSize: { in: 'query', type: 'integer', description: 'From 10 to 100, 25 by default.' } }, result: { data: [video] } },
    'videos.get': { docs: ref, path: '/videos/{videoId}', params: { videoId: { in: 'path', type: 'string', required: true } },
      result: video },
    // Adds a new private video, fetched from the URL given as `source` or copied from the video it names: its every
    // URL, thumbnail and MP4 included, then needs a private token.
    'videos.create': { docs: ref, method: 'POST', kind: 'write', path: '/videos',
      params: { title: { in: 'body', type: 'string', required: true },
        public: { in: 'body', type: false, required: true, description: 'The video is private: each play session needs its own token.' },
        source: { in: 'body', type: 'string', required: true, description: "A video's URL for api.video to fetch, or the id of a video to copy." },
        description: { in: 'body', type: 'string' } },
      result: video },
  },
});
