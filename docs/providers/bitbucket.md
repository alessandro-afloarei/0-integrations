# Bitbucket

Generated from [`src/catalogue/bitbucket.ts`](../../src/catalogue/bitbucket.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/bitbucket/rest/intro/#authentication>
- Import: `import { bitbucket } from '0-integrations/catalogue/bitbucket'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.bitbucket.org/2.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.bitbucket` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://bitbucket.org/site/oauth2/authorize`; the code is exchanged at `https://bitbucket.org/site/oauth2/access_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/bitbucket`.
- Scopes: none.
- Refresh: `https://bitbucket.org/site/oauth2/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(bitbucket, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own account: an app for other people connects with the OAuth 2 sign-in, as Atlassian recommends. Give it read:user:bitbucket, read:repository:bitbucket, read:pullrequest:bitbucket and write:pullrequest:bitbucket, and an expiry of at most a year. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.repositories.list(…)`

`GET /repositories/{workspace}` · [docs](<https://developer.atlassian.com/cloud/bitbucket/rest/api-group-repositories/#api-repositories-workspace-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | path | `string` | yes |

Yields `{ uuid: string; full_name?: string; name?: string; links?: { html?: { href?: string } }; created_on?: string; updated_on?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.repositories.get(…)`

`GET /repositories/{workspace}/{repo_slug}` · [docs](<https://developer.atlassian.com/cloud/bitbucket/rest/api-group-repositories/#api-repositories-workspace-repo-slug-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | path | `string` | yes |
| `repo_slug` | path | `string` | yes |

Returns `{ uuid: string; full_name?: string; name?: string; links?: { html?: { href?: string } }; created_on?: string; updated_on?: string }` (or `null` on 404).

### `api.pullRequests.list(…)`

`GET /repositories/{workspace}/{repo_slug}/pullrequests` · [docs](<https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | path | `string` | yes |
| `repo_slug` | path | `string` | yes |
| `state` | query | `string` (`OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`) | no |

Yields `{ id: integer; title?: string; state?: string; links?: { html?: { href?: string } }; created_on?: string; updated_on?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.pullRequests.get(…)`

`GET /repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}` · [docs](<https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-pull-request-id-get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | path | `string` | yes |
| `repo_slug` | path | `string` | yes |
| `pull_request_id` | path | `integer` | yes |

Returns `{ id: integer; title?: string; state?: string; links?: { html?: { href?: string } }; created_on?: string; updated_on?: string }` (or `null` on 404).

### `api.pullRequests.create(…)`

`POST /repositories/{workspace}/{repo_slug}/pullrequests` · [docs](<https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/#api-repositories-workspace-repo-slug-pullrequests-post>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `workspace` | path | `string` | yes |
| `repo_slug` | path | `string` | yes |
| `title` | body | `string` | yes |
| `source` | body | `{ branch: { name: string } }` | yes |
| `destination` | body | `{ branch: { name: string } }` | no |
| `description` | body | `string` | no |
| `close_source_branch` | body | `boolean` | no |

Returns `{ id: integer; title?: string; state?: string; links?: { html?: { href?: string } }; created_on?: string; updated_on?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hub-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/bitbucket`.
