import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr, queryStr } from '../catalogue-helpers.js';
const deployment = { id: 'string', readyState: 'string', 'name?': 'string', 'projectId?': 'string', 'url?': 'string', 'inspectorUrl?': 'string', 'createdAt?': 'number' } as const;
const teamId = { in: 'query', type: 'string', description: 'The team to act on. By default, a request with a full-account token targets your default team.' } as const;
const deployments = 'https://vercel.com/docs/rest-api/deployments';
export const vercel = defineProvider({
  id: 'vercel', name: 'Vercel', docs: 'https://vercel.com/docs/rest-api#authentication', categories: ['code'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true, help: 'Create it on the Account Tokens page with the Full Account scope: a project-scoped token cannot read your user, so sign-in fails. It expires on the date you choose when you create it.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.vercel.com', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/v2/user' }, id: 'user.id', name: ['user.name', 'user.username', 'user.email'], rejectWhen: [{ status: 403, path: 'error.invalidToken', equals: true }] },
  errors: { detail: 'error.code' },
  webhook: { kind: 'hmac', header: 'x-vercel-signature', hash: 'sha1', deliveryId: { body: ['id'] } },
  paging: { until: { kind: 'cursor', next: 'pagination.next', send: { query: 'until' } } },
  operations: {
    'deployments.list': { docs: `${deployments}/list-deployments`, path: '/v7/deployments', paging: 'until', records: 'deployments', params: { projectId: queryStr, limit: { in: 'query', type: 'number' }, teamId }, result: { deployments: [{ uid: 'string', name: 'string', readyState: 'string', projectId: 'string', 'url?': 'string', 'inspectorUrl?': 'string', createdAt: 'number' }], pagination: { count: 'number', 'next?': 'number', 'prev?': 'number' } } },
    'deployments.get': { docs: `${deployments}/get-a-deployment-by-id-or-url`, path: '/v13/deployments/{idOrUrl}', params: { idOrUrl: pathStr, teamId }, result: deployment },
    'deployments.create': { docs: `${deployments}/create-a-new-deployment`, method: 'POST', path: '/v13/deployments', params: { name: bodyReq, project: bodyStr, target: bodyStr, deploymentId: bodyStr, gitSource: { in: 'body', type: 'unknown' }, teamId }, result: deployment },
    'projects.list': { docs: 'https://vercel.com/docs/rest-api/projects/retrieve-a-list-of-projects', path: '/v10/projects', params: { limit: queryStr, teamId } },
  },
});
