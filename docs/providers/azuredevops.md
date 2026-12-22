# Azure DevOps

Generated from [`src/catalogue/azuredevops.ts`](../../src/catalogue/azuredevops.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops>
- Import: `import { azuredevops } from '0-integrations/catalogue/azuredevops'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://dev.azure.com/{organization}`
- Base `profile`: `https://app.vssps.visualstudio.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.azuredevops` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `organization` | Organization | the user | The name of your Azure DevOps organization, as in https://dev.azure.com/\<organization\>. |

Before consenting, the user reads: “Only a work or school account can connect: not a personal Microsoft account, nor a guest signing in to another organization's tenant. It is granted every Azure DevOps permission the app is registered for, which the app's maker chooses. For what this connection does, an app registers vso.code\_write, vso.profile and vso.project: they let it read your profile and your organizations, projects and teams, read, search, change and delete source code, create and manage pull requests and code reviews, and create and update service hook subscriptions and be notified of code events through them. It keeps this access for an extended time.”

- Redirect URI: `<baseUrl>/callback/azuredevops`.
- Scopes: `499b84ac-1321-427f-aa17-267ca6975798/.default`, `offline_access`.
- Refresh: `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`.
- Revoke: none declared.

### Key

Use `signInWith(azuredevops, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, an empty user and password `{personalAccessToken}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `organization` | Organization | the user | The name of your Azure DevOps organization, as in https://dev.azure.com/\<organization\>. |
| `personalAccessToken` | Personal access token | the user, secret | For your own scripts and tools: a token scoped to this organization, with the Code (read and write) and Project and team (read) scopes. Microsoft says not to use personal access tokens as long-term credentials for production applications or services. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.repositories.list(…)`

`GET /_apis/git/repositories?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/list?view=azure-devops-rest-7.1>)

Returns `{ count?: integer; value: { id: string; name?: string; project?: { id?: string }; defaultBranch?: string; webUrl?: string }[] }`.

### `api.repositories.get(…)`

`GET /_apis/git/repositories/{repositoryId}?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/get-repository?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `repositoryId` | path | `string` | yes |

Returns `{ id: string; name?: string; project?: { id?: string }; defaultBranch?: string; webUrl?: string }`.

### `api.pullRequests.list(…)`

`GET /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-requests?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | `string` | yes |  |
| `$top` | query | `integer` | no | The number of pull requests to retrieve. |

Yields `{ pullRequestId: integer; title?: string; status?: string; repository?: { id?: string }; sourceRefName?: string; targetRefName?: string; creationDate?: string; closedDate?: string }`.

Paged (`offset`), read with `for await`.

### `api.pullRequests.get(…)`

`GET /_apis/git/repositories/{repositoryId}/pullrequests/{pullRequestId}?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-request?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `repositoryId` | path | `string` | yes |
| `pullRequestId` | path | `integer` | yes |

Returns `{ pullRequestId: integer; title?: string; status?: string; repository?: { id?: string }; sourceRefName?: string; targetRefName?: string; creationDate?: string; closedDate?: string }`.

### `api.pullRequests.create(…)`

`POST /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/create?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `repositoryId` | path | `string` | yes |
| `sourceRefName` | body | `string` | no |
| `targetRefName` | body | `string` | no |
| `title` | body | `string` | no |
| `description` | body | `string` | no |
| `isDraft` | body | `boolean` | no |

Returns `{ pullRequestId: integer; title?: string; status?: string; repository?: { id?: string }; sourceRefName?: string; targetRefName?: string; creationDate?: string; closedDate?: string }`.

### `api.projects.list(…)`

`GET /_apis/projects?api-version=7.1` · [docs](<https://learn.microsoft.com/en-us/rest/api/azure/devops/core/projects/list?view=azure-devops-rest-7.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `$top` | query | `integer` | no |
| `$skip` | query | `integer` | no |

Returns `{ count?: integer; value: { id: string; name?: string; state?: string; lastUpdateTime?: string }[] }`.
