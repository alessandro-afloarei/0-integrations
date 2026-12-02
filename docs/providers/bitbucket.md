# Bitbucket

Generated from [`src/catalogue/bitbucket.ts`](../../src/catalogue/bitbucket.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bitbucket`, imported from `0-integrations/catalogue/bitbucket`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.atlassian.com/cloud/bitbucket/rest/intro/#authentication
- Base URL: `https://api.bitbucket.org/2.0`

## Sign-in

### OAuth 2

The person consents at `https://bitbucket.org/site/oauth2/authorize`; the code is exchanged at `https://bitbucket.org/site/oauth2/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own account: an app for other people connects with the OAuth 2 sign-in, as Atlassian recommends. Give it read:user:bitbucket, read:repository:bitbucket, read:pullrequest:bitbucket and write:pullrequest:bitbucket, and an expiry of at most a year. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://bitbucket.org/site/oauth2/access_token`.
- Revoke: none declared.

```ts
import { bitbucket } from '0-integrations/catalogue/bitbucket';

// In integrations({ ... }):
entries: [bitbucket],
oauth: { bitbucket: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/bitbucket; the person starts with a form posted to https://app.example.com/api/integrations/connect/bitbucket.
const api = await app.open(bitbucket, connectionId, owner);
const answer = await api?.repositories.list({ workspace: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own account: an app for other people connects with the OAuth 2 sign-in, as Atlassian recommends. Give it read:user:bitbucket, read:repository:bitbucket, read:pullrequest:bitbucket and write:pullrequest:bitbucket, and an expiry of at most a year. |

```ts
import { bitbucket } from '0-integrations/catalogue/bitbucket';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(bitbucket, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/bitbucket.
const api = await app.open(bitbucket, connectionId, owner);
const answer = await api?.repositories.list({ workspace: … });
```

## Operations

A key ending in `?` may be missing or null.

### `repositories.list`

`GET /repositories/{workspace}` · [docs](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-repositories/#api-repositories-workspace-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | path | a string | yes |  |

Returns an object with `values` (a list, each an object with `uuid` (a string), `full_name?` (a string), `name?` (a string), `links?` (an object with `html?` (an object with `href?` (a string))), `created_on?` (a string), `updated_on?` (a string)), `next?` (a string).

Paged (`nextUrl`): a walk reads the records at `values`.

### `repositories.get`

`GET /repositories/{workspace}/{repo_slug}` · [docs](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-repositories/#api-repositories-workspace-repo-slug-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | path | a string | yes |  |
| `repo_slug` | path | a string | yes |  |

Returns an object with `uuid` (a string), `full_name?` (a string), `name?` (a string), `links?` (an object with `html?` (an object with `href?` (a string))), `created_on?` (a string), `updated_on?` (a string), or null when it is not found.

### `pullRequests.list`

`GET /repositories/{workspace}/{repo_slug}/pullrequests` · [docs](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | path | a string | yes |  |
| `repo_slug` | path | a string | yes |  |
| `state` | query | a string, one of `OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED` | no |  |

Returns an object with `values` (a list, each an object with `id` (an integer), `title?` (a string), `state?` (a string), `links?` (an object with `html?` (an object with `href?` (a string))), `created_on?` (a string), `updated_on?` (a string)), `next?` (a string).

Paged (`nextUrl`): a walk reads the records at `values`.

### `pullRequests.get`

`GET /repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}` · [docs](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-pull-request-id-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | path | a string | yes |  |
| `repo_slug` | path | a string | yes |  |
| `pull_request_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `title?` (a string), `state?` (a string), `links?` (an object with `html?` (an object with `href?` (a string))), `created_on?` (a string), `updated_on?` (a string), or null when it is not found.

### `pullRequests.create`

`POST /repositories/{workspace}/{repo_slug}/pullrequests` · [docs](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | path | a string | yes |  |
| `repo_slug` | path | a string | yes |  |
| `title` | body | a string | yes |  |
| `source` | body | an object with `branch` (an object with `name` (a string)) | yes |  |
| `destination` | body | an object with `branch` (an object with `name` (a string)) | no |  |
| `description` | body | a string | no |  |
| `close_source_branch` | body | a boolean | no |  |

Returns an object with `id` (an integer), `title?` (a string), `state?` (a string), `links?` (an object with `html?` (an object with `href?` (a string))), `created_on?` (a string), `updated_on?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hub-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/bitbucket` once `webhooks: { secrets: { bitbucket: secret } }` holds the secret.
