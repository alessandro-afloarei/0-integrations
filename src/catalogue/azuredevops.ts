import { defineProvider } from '../catalogue.js';
import { bodyBool, bodyStr, pathInt, pathStr, queryInt } from '../catalogue-helpers.js';
const v = '?api-version=7.1';
const repository = { id: 'string', 'name?': 'string', 'project?': { 'id?': 'string' }, 'defaultBranch?': 'string', 'webUrl?': 'string' } as const;
const pullRequest = { pullRequestId: 'integer', 'title?': 'string', 'status?': 'string', 'repository?': { 'id?': 'string' }, 'sourceRefName?': 'string', 'targetRefName?': 'string', 'creationDate?': 'string', 'closedDate?': 'string' } as const;
const ref = 'https://learn.microsoft.com/en-us/rest/api/azure/devops';
const organization = { name: 'organization', title: 'Organization', help: 'The name of your Azure DevOps organization, as in https://dev.azure.com/<organization>.' } as const;
const view = '?view=azure-devops-rest-7.1';
const devops = '499b84ac-1321-427f-aa17-267ca6975798';
export const azuredevops = defineProvider({
  id: 'azuredevops', name: 'Azure DevOps', docs: 'https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops', categories: ['code'],
  fields: [organization],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize', tokenUrl: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/token', authorizeParams: { response_type: 'code', response_mode: 'query' }, help: "Only a work or school account can connect: not a personal Microsoft account, nor a guest signing in to another organization's tenant. It is granted every Azure DevOps permission the app is registered for, which the app's maker chooses. For what this connection does, an app registers vso.code_write, vso.profile and vso.project: they let it read your profile and your organizations, projects and teams, read, search, change and delete source code, create and manage pull requests and code reviews, and create and update service hook subscriptions and be notified of code events through them. It keeps this access for an extended time." }, { kind: 'key', send: { basic: ['', '{personalAccessToken}'] }, fields: [organization, { name: 'personalAccessToken', title: 'Personal access token', secret: true, help: 'For your own scripts and tools: a token scoped to this organization, with the Code (read and write) and Project and team (read) scopes. Microsoft says not to use personal access tokens as long-term credentials for production applications or services.' }], identify: { request: { path: '/_apis/projects', query: { 'api-version': '7.1' } } } }],
  scopes: { default: [`${devops}/.default`, 'offline_access'] },
  http: { baseUrl: 'https://dev.azure.com/{organization}', bases: { profile: 'https://app.vssps.visualstudio.com' }, retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  identify: { request: { base: 'profile', path: '/_apis/profile/profiles/me', query: { 'api-version': '7.1' } }, id: 'id', name: ['displayName', 'emailAddress'] },
  paging: { skip: { kind: 'offset', send: { query: '$skip' }, list: 'value' } },
  operations: {
    'repositories.list': { docs: `${ref}/git/repositories/list${view}`, path: `/_apis/git/repositories${v}`, result: { 'count?': 'integer', value: [repository] } },
    'repositories.get': { docs: `${ref}/git/repositories/get-repository${view}`, path: `/_apis/git/repositories/{repositoryId}${v}`, params: { repositoryId: pathStr }, result: repository },
    'pullRequests.list': { docs: `${ref}/git/pull-requests/get-pull-requests${view}`, path: `/_apis/git/repositories/{repositoryId}/pullrequests${v}`, paging: 'skip', records: 'value', params: { repositoryId: pathStr, $top: { in: 'query', type: 'integer', description: 'The number of pull requests to retrieve.' } }, result: { value: [pullRequest] } },
    'pullRequests.get': { docs: `${ref}/git/pull-requests/get-pull-request${view}`, path: `/_apis/git/repositories/{repositoryId}/pullrequests/{pullRequestId}${v}`, params: { repositoryId: pathStr, pullRequestId: pathInt }, result: pullRequest },
    'pullRequests.create': { docs: `${ref}/git/pull-requests/create${view}`, method: 'POST', path: `/_apis/git/repositories/{repositoryId}/pullrequests${v}`, params: { repositoryId: pathStr, sourceRefName: bodyStr, targetRefName: bodyStr, title: bodyStr, description: bodyStr, isDraft: bodyBool }, result: pullRequest },
    'projects.list': { docs: `${ref}/core/projects/list${view}`, path: `/_apis/projects${v}`, params: { $top: queryInt, $skip: queryInt }, result: { 'count?': 'integer', value: [{ id: 'string', 'name?': 'string', 'state?': 'string', 'lastUpdateTime?': 'string' }] } },
  },
});
