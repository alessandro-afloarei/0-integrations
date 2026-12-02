# Azure DevOps

Generated from [`src/catalogue/azuredevops.ts`](../../src/catalogue/azuredevops.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `azuredevops`, imported from `0-integrations/catalogue/azuredevops`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://learn.microsoft.com/en-us/azure/devops/integrate/get-started/authentication/entra-oauth?view=azure-devops
- Base URL: `https://dev.azure.com/{organization}`

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `organization` | Organization | the person |  |  | The name of your Azure DevOps organization, as in https://dev.azure.com/<organization>. |

Before consenting, the person reads: “Only a work or school account can connect: not a personal Microsoft account, nor a guest signing in to another organization's tenant. It is granted every Azure DevOps permission the app is registered for, which the app's maker chooses. For what this connection does, an app registers vso.code_write, vso.profile and vso.project: they let it read your profile and your organizations, projects and teams, read, search, change and delete source code, create and manage pull requests and code reviews, and create and update service hook subscriptions and be notified of code events through them. It keeps this access for an extended time.”

- Scopes asked: `499b84ac-1321-427f-aa17-267ca6975798/.default`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/organizations/oauth2/v2.0/token`.
- Revoke: none declared.

```ts
import { azuredevops } from '0-integrations/catalogue/azuredevops';

// In integrations({ ... }):
entries: [azuredevops],
oauth: { azuredevops: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/azuredevops; the person starts with a form posted to https://app.example.com/api/integrations/connect/azuredevops.
const api = await app.open(azuredevops, connectionId, owner);
const answer = await api?.repositories.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `organization` | Organization | the person |  |  | The name of your Azure DevOps organization, as in https://dev.azure.com/<organization>. |
| `personalAccessToken` | Personal access token | the person, secret |  |  | For your own scripts and tools: a token scoped to this organization, with the Code (read and write) and Project and team (read) scopes. Microsoft says not to use personal access tokens as long-term credentials for production applications or services. |

```ts
import { azuredevops } from '0-integrations/catalogue/azuredevops';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(azuredevops, 'key')],

// The person's form posts { secret: { personalAccessToken }, values: { organization } } to https://app.example.com/api/integrations/connect/azuredevops.
const api = await app.open(azuredevops, connectionId, owner);
const answer = await api?.repositories.list();
```

## Operations

A key ending in `?` may be missing or null.

### `repositories.list`

`GET /_apis/git/repositories?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/list?view=azure-devops-rest-7.1)

Returns an object with `count?` (an integer), `value` (a list, each an object with `id` (a string), `name?` (a string), `project?` (an object with `id?` (a string)), `defaultBranch?` (a string), `webUrl?` (a string)).

### `repositories.get`

`GET /_apis/git/repositories/{repositoryId}?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/repositories/get-repository?view=azure-devops-rest-7.1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `project?` (an object with `id?` (a string)), `defaultBranch?` (a string), `webUrl?` (a string).

### `pullRequests.list`

`GET /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-requests?view=azure-devops-rest-7.1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `$top` | query | an integer | no | The number of pull requests to retrieve. |

Returns an object with `value` (a list, each an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string)).

Paged (`offset`): a walk reads the records at `value`.

### `pullRequests.get`

`GET /_apis/git/repositories/{repositoryId}/pullrequests/{pullRequestId}?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/get-pull-request?view=azure-devops-rest-7.1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `pullRequestId` | path | an integer | yes |  |

Returns an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string).

### `pullRequests.create`

`POST /_apis/git/repositories/{repositoryId}/pullrequests?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/git/pull-requests/create?view=azure-devops-rest-7.1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repositoryId` | path | a string | yes |  |
| `sourceRefName` | body | a string | no |  |
| `targetRefName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `description` | body | a string | no |  |
| `isDraft` | body | a boolean | no |  |

Returns an object with `pullRequestId` (an integer), `title?` (a string), `status?` (a string), `repository?` (an object with `id?` (a string)), `sourceRefName?` (a string), `targetRefName?` (a string), `creationDate?` (a string), `closedDate?` (a string).

### `projects.list`

`GET /_apis/projects?api-version=7.1` · [docs](https://learn.microsoft.com/en-us/rest/api/azure/devops/core/projects/list?view=azure-devops-rest-7.1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$top` | query | an integer | no |  |
| `$skip` | query | an integer | no |  |

Returns an object with `count?` (an integer), `value` (a list, each an object with `id` (a string), `name?` (a string), `state?` (a string), `lastUpdateTime?` (a string)).
