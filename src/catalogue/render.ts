import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr, queryInt } from '../catalogue-helpers.js';
const deploy = { id: 'string', 'status?': 'string', 'commit?': { 'id?': 'string', 'message?': 'string' }, 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
export const render = defineProvider({
  id: 'render', name: 'Render', docs: 'https://api-docs.render.com/reference/authentication', categories: ['code'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Create it in Account Settings for the workspace the app works on, with Read on services and Run on deploys. Your member role caps what the key can do: a Viewer or Billing member cannot trigger deploys.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.render.com/v1', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/users' }, id: 'id', name: ['name', 'email'] },
  errors: { detail: 'code' },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
  paging: { cursor: { kind: 'last', next: 'cursor', send: { query: 'cursor' } } },
  operations: {
    'deploys.list': { docs: 'https://api-docs.render.com/reference/list-deploys', path: '/services/{serviceId}/deploys', params: { serviceId: pathStr, limit: queryInt }, paging: 'cursor', result: [{ 'deploy?': deploy, 'cursor?': 'string' }] },
    'deploys.get': { docs: 'https://api-docs.render.com/reference/retrieve-deploy', path: '/services/{serviceId}/deploys/{deployId}', params: { serviceId: pathStr, deployId: pathStr }, result: deploy },
    'deploys.create': { docs: 'https://api-docs.render.com/reference/create-deploy', method: 'POST', path: '/services/{serviceId}/deploys', params: { serviceId: pathStr, commitId: bodyStr } },
    'services.list': { docs: 'https://api-docs.render.com/reference/list-services', path: '/services', params: { limit: queryInt }, paging: 'cursor', result: [{ service: { id: 'string', name: 'string', type: 'string', ownerId: 'string', suspended: 'string', dashboardUrl: 'string', createdAt: 'string', updatedAt: 'string' }, cursor: 'string' }] },
  },
});
