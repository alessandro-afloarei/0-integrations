# Azure DevOps

Generated from [`src/catalogue/azuredevops.ts`](../../src/catalogue/azuredevops.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops>
- Id: `azuredevops`, imported from `0-integrations/catalogue/azuredevops`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://dev.azure.com/{organization}`
- The `profile` base: `https://app.vssps.visualstudio.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.azuredevops` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `organization` | Organization | the person |  |  | The name of your Azure DevOps organization, as in https://dev.azure.com/\<organization\>. |

Before consenting, the person reads: “Only a work or school account can connect: not a personal Microsoft account, nor a guest signing in to another organization's tenant. It is granted every Azure DevOps permission the app is registered for, which the app's maker chooses. For what this connection does, an app registers vso.code\_write, vso.profile and vso.project: they let it read your profile and your organizations, projects and teams, read, search, change and delete source code, create and manage pull requests and code reviews, and create and update service hook subscriptions and be notified of code events through them. It keeps this access for an extended time.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/azuredevops`.
- Scopes asked: `499b84ac-1321-427f-aa17-267ca6975798/.default`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(azuredevops, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, an empty user and password `{personalAccessToken}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `organization` | Organization | the person |  |  | The name of your Azure DevOps organization, as in https://dev.azure.com/\<organization\>. |
| `personalAccessToken` | Personal access token | the person, secret |  |  | For your own scripts and tools: a token scoped to this organization, with the Code (read and write) and Project and team (read) scopes. Microsoft says not to use personal access tokens as long-term credentials for production applications or services. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.repositories.list(…)`

`GET /_apis/git/repositories?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/list?view=azure-devops-rest-7.1>)

Returns an object with `count?` (an integer), `value` (a list, each an object with `id` (a string), `name?` (a string), `project?` (an object with `id?` (a string)), `defaultBranch?` (a string), `webUrl?` (a string)).

### `api.repositories.get(…)`

`GET /_apis/git/repositories/{repositoryId}?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/get-repository?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `project?` (an object with `id?` (a string)), `defaultBranch?` (a string), `webUrl?` (a string).

### `api.pullRequests.list(…)`

`GET /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-requests?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `$top` | query | an integer | no | The number of pull requests to retrieve. |

Yields each record: an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string).

Paged (`offset`), read with `for await`.

### `api.pullRequests.get(…)`

`GET /_apis/git/repositories/{repositoryId}/pullrequests/{pullRequestId}?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-request?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `pullRequestId` | path | an integer | yes |  |

Returns an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string).

### `api.pullRequests.create(…)`

`POST /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/create?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `sourceRefName` | body | a string | no |  |
| `targetRefName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `description` | body | a string | no |  |
| `isDraft` | body | a boolean | no |  |

Returns an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string).

### `api.projects.list(…)`

`GET /_apis/projects?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/core/projects/list?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$top` | query | an integer | no |  |
| `$skip` | query | an integer | no |  |

Returns an object with `count?` (an integer), `value` (a list, each an object with `id` (a string), `name?` (a string), `state?` (a string), `lastUpdateTime?` (a string)).
