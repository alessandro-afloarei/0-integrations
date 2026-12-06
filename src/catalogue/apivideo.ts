import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr } from '../catalogue-helpers.js';
const ref = 'https://docs.api.video/reference/api/Videos';
const video = { videoId: 'string', 'title?': 'string', 'description?': 'string', 'public?': 'boolean', 'createdAt?': 'string', 'updatedAt?': 'string', 'publishedAt?': 'string' } as const;
export const apivideo = defineProvider({
  id: 'apivideo', name: 'api.video', docs: 'https://docs.api.video/reference/authentication-guide', categories: ['storage'],
  fields: [{ name: 'apiKey', title: 'Production API key', secret: true, help: 'For your own account: the project\'s Production API key, under API Keys in the dashboard (a Production key needs a paid plan). It reaches every video of the project, and can also delete them.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }],
  http: { baseUrl: 'https://ws.api.video', retry: { wait: { header: 'x-ratelimit-retry-after', unit: 's' } } },
  identify: { request: { path: '/videos', query: { pageSize: '10' } } },
  webhook: { kind: 'hmac', header: 'x-api-video-signature' },
  paging: { page: { kind: 'page', send: { query: 'currentPage' }, list: 'data' } },
  operations: {
    'videos.list': { docs: ref, path: '/videos', paging: 'page', records: 'data', params: { pageSize: { in: 'query', type: 'integer', description: 'From 10 to 100, 25 by default.' } }, result: { data: [video] } },
    'videos.get': { docs: ref, path: '/videos/{videoId}', params: { videoId: pathStr }, result: video },
    'videos.create': { docs: ref, method: 'POST', kind: 'write', path: '/videos', params: { title: bodyReq, public: { in: 'body', type: false, required: true, description: 'The video is private: each play session needs its own token.' }, source: { in: 'body', type: 'string', required: true, description: "A video's URL for api.video to fetch, or the id of a video to copy." }, description: bodyStr }, result: video },
  },
});
