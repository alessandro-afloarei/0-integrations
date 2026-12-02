import { defineProvider } from '../catalogue.js';

/** Azure DevOps Services on a Microsoft Entra grant, or a personal access token (it cannot call the Profiles API):
 * https://learn.microsoft.com/en-us/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate
 * Register the app for "Multiple Entra ID tenants" with Azure DevOps' delegated permissions vso.code_write, vso.profile
 * and vso.project. */
const v = '?api-version=7.1';
const id = { in: 'path', type: 'string', required: true } as const;
const repository = { id: 'string', 'name?': 'string', 'project?': { 'id?': 'string' }, 'defaultBranch?': 'string',
  'webUrl?': 'string' } as const;
const pullRequest = { pullRequestId: 'integer', 'title?': 'string', 'status?': 'string', 'repository?': { 'id?': 'string' },
  'sourceRefName?': 'string', 'targetRefName?': 'string', 'creationDate?': 'string', 'closedDate?': 'string' } as const;
const ref = 'https://learn.microsoft.com/en-us/rest/api/azure/devops';
const organization = { name: 'organization', title: 'Organization',
  help: 'The name of your Azure DevOps organization, as in https://dev.azure.com/<organization>.' } as const;
const view = '?view=azure-devops-rest-7.1';
// Azure DevOps' resource id in Microsoft Entra.
const devops = '499b84ac-1321-427f-aa17-267ca6975798';

export const azuredevops = defineProvider({
  id: 'azuredevops', name: 'Azure DevOps',
  docs: 'https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops',
  categories: ['code'],
  fields: [organization],
  // Entra serves no personal Microsoft account for Azure DevOps, whatever the tenant; the tenant is fixed to
  // `organizations`, which also leaves out a guest of another tenant:
  // https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/token',
    authorizeParams: { response_type: 'code', response_mode: 'query' },
    help: "Only a work or school account can connect: not a personal Microsoft account, nor a guest signing in to another organization's tenant. It is granted every Azure DevOps permission the app is registered for, which the app's maker chooses. For what this connection does, an app registers vso.code_write, vso.profile and vso.project: they let it read your profile and your organizations, projects and teams, read, search, change and delete source code, create and manage pull requests and code reviews, and create and update service hook subscriptions and be notified of code events through them. It keeps this access for an extended time." },
  // The token as Basic with an empty user; it lists the organization's projects as its credential check:
  // https://learn.microsoft.com/en-us/rest/api/azure/devops/?view=azure-devops-rest-7.1
  { kind: 'key', send: { basic: ['', '{personalAccessToken}'] }, fields: [organization, { name: 'personalAccessToken',
    title: 'Personal access token', secret: true,
    help: 'For your own scripts and tools: a token scoped to this organization, with the Code (read and write) and Project and team (read) scopes. Microsoft says not to use personal access tokens as long-term credentials for production applications or services.' }],
  identify: { request: { path: '/_apis/projects', query: { 'api-version': '7.1' } } } }],
  // `.default`: every Azure DevOps permission the app is registered for ("all scopes that the app is permissioned
  // for"); a request cannot name others beside it. And `offline_access`, a refresh token:
  // https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops
  scopes: { default: [`${devops}/.default`, 'offline_access'] },
  // No revoke: it signs in through Microsoft Entra, where deleting one app's grant (DELETE /oAuth2PermissionGrants/{id}) needs a Microsoft Entra role, as the `microsoft` entry says: https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops
  // A 429 may send Retry-After: https://learn.microsoft.com/en-us/azure/devops/integrate/concepts/rate-limits
  http: { baseUrl: 'https://dev.azure.com/{organization}', bases: { profile: 'https://app.vssps.visualstudio.com' },
    retry: { wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } } },
  // https://learn.microsoft.com/en-us/rest/api/azure/devops/profile/profiles/get?view=azure-devops-rest-7.1
  identify: { request: { base: 'profile', path: '/_apis/profile/profiles/me', query: { 'api-version': '7.1' } }, id: 'id',
    name: ['displayName', 'emailAddress'] },
  paging: { skip: { kind: 'offset', send: { query: '$skip' }, list: 'value' } },
  operations: {
    'repositories.list': { docs: `${ref}/git/repositories/list${view}`, path: `/_apis/git/repositories${v}`,
      result: { 'count?': 'integer', value: [repository] } },
    'repositories.get': { docs: `${ref}/git/repositories/get-repository${view}`,
      path: `/_apis/git/repositories/{repositoryId}${v}`, params: { repositoryId: id }, result: repository },
    // Active pull requests only: the page's `searchCriteria.status` "Defaults to Active if unset".
    'pullRequests.list': { docs: `${ref}/git/pull-requests/get-pull-requests${view}`,
      path: `/_apis/git/repositories/{repositoryId}/pullrequests${v}`, paging: 'skip', records: 'value',
      params: { repositoryId: id, $top: { in: 'query', type: 'integer', description: 'The number of pull requests to retrieve.' } },
      result: { value: [pullRequest] } },
    'pullRequests.get': { docs: `${ref}/git/pull-requests/get-pull-request${view}`,
      path: `/_apis/git/repositories/{repositoryId}/pullrequests/{pullRequestId}${v}`,
      params: { repositoryId: id, pullRequestId: { in: 'path', type: 'integer', required: true } }, result: pullRequest },
    // No body key is marked required: send sourceRefName and targetRefName as full refs (refs/heads/…), and title.
    'pullRequests.create': { docs: `${ref}/git/pull-requests/create${view}`, method: 'POST',
      path: `/_apis/git/repositories/{repositoryId}/pullrequests${v}`,
      params: { repositoryId: id, sourceRefName: { in: 'body', type: 'string' }, targetRefName: { in: 'body', type: 'string' },
        title: { in: 'body', type: 'string' }, description: { in: 'body', type: 'string' }, isDraft: { in: 'body', type: 'boolean' } },
      result: pullRequest },
    'projects.list': { docs: `${ref}/core/projects/list${view}`, path: `/_apis/projects${v}`,
      params: { $top: { in: 'query', type: 'integer' }, $skip: { in: 'query', type: 'integer' } },
      result: { 'count?': 'integer', value: [{ id: 'string', 'name?': 'string', 'state?': 'string', 'lastUpdateTime?': 'string' }] } },
  },
});
