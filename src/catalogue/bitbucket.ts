import { defineProvider } from '../catalogue.js';
import { bodyBool, bodyReq, bodyStr, pathInt, pathStr } from '../catalogue-helpers.js';
const link = { 'links?': { 'html?': { 'href?': 'string' } } } as const;
const repository = { uuid: 'string', 'full_name?': 'string', 'name?': 'string', ...link, 'created_on?': 'string', 'updated_on?': 'string' } as const;
const pullRequest = { id: 'integer', 'title?': 'string', 'state?': 'string', ...link, 'created_on?': 'string', 'updated_on?': 'string' } as const;
const branch = { branch: { name: 'string' } } as const;
const ref = 'https://developer.atlassian.com/cloud/bitbucket/rest';
export const bitbucket = defineProvider({
  id: 'bitbucket', name: 'Bitbucket', docs: `${ref}/intro/#authentication`, categories: ['code'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'For your own account: an app for other people connects with the OAuth 2 sign-in, as Atlassian recommends. Give it read:user:bitbucket, read:repository:bitbucket, read:pullrequest:bitbucket and write:pullrequest:bitbucket, and an expiry of at most a year.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://bitbucket.org/site/oauth2/authorize', tokenUrl: 'https://bitbucket.org/site/oauth2/access_token', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  scopes: { default: [] },
  http: { baseUrl: 'https://api.bitbucket.org/2.0', retry: {} },
  identify: { request: { path: '/user' }, id: 'uuid', name: ['display_name', 'nickname'] },
  paging: { next: { kind: 'nextUrl', next: 'next' } },
  webhook: { kind: 'hmac', header: 'x-hub-signature', prefix: 'sha256=' },
  operations: {
    'repositories.list': { docs: `${ref}/api-group-repositories/#api-repositories-workspace-get`, path: '/repositories/{workspace}', paging: 'next', records: 'values', params: { workspace: pathStr }, result: { values: [repository], 'next?': 'string' } },
    'repositories.get': { docs: `${ref}/api-group-repositories/#api-repositories-workspace-repo-slug-get`, path: '/repositories/{workspace}/{repo_slug}', notFound: 'null', params: { workspace: pathStr, repo_slug: pathStr }, result: repository },
    'pullRequests.list': { docs: `${ref}/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-get`, path: '/repositories/{workspace}/{repo_slug}/pullrequests', paging: 'next', records: 'values', params: { workspace: pathStr, repo_slug: pathStr, state: { in: 'query', type: 'string', enum: ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'] } }, result: { values: [pullRequest], 'next?': 'string' } },
    'pullRequests.get': { docs: `${ref}/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-pull-request-id-get`, path: '/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}', notFound: 'null', params: { workspace: pathStr, repo_slug: pathStr, pull_request_id: pathInt }, result: pullRequest },
    'pullRequests.create': { docs: `${ref}/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-post`, method: 'POST', path: '/repositories/{workspace}/{repo_slug}/pullrequests', params: { workspace: pathStr, repo_slug: pathStr, title: bodyReq, source: { in: 'body', type: branch, required: true }, destination: { in: 'body', type: branch }, description: bodyStr, close_source_branch: bodyBool }, result: pullRequest },
  },
});
