# Netlify

Generated from [`src/catalogue/netlify.ts`](../../src/catalogue/netlify.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `netlify`, imported from `0-integrations/catalogue/netlify`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#authentication
- Base URL: `https://api.netlify.com/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Netlify account: Netlify requires OAuth 2 of a public integration that others use, which this connection does not offer. Create it under Applications, Personal access tokens, with an expiration date. No scope is chosen for it: it acts as your Netlify user in the API. In a team that requires SAML single sign-on, tick Allow access to my SAML-based Netlify team, or the team denies it. Resetting your password ends it. |

```ts
import { netlify } from '0-integrations/catalogue/netlify';

// In integrations({ ... }):
entries: [netlify],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/netlify.
const api = await app.open(netlify, connectionId, owner);
const answer = await api?.sites.list();
```

## Operations

A key ending in `?` may be missing or null.

### `sites.list`

`GET /sites` · [docs](https://open-api.netlify.com/#tag/site/operation/listSites)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 100 a page at most, and by default. |
| `name` | query | a string | no |  |
| `filter` | query | a string, one of `all`, `owner`, `guest` | no |  |

Returns a list, each an object with `id` (a string), `name?` (a string), `state?` (a string), `url?` (a string), `admin_url?` (a string), `account_slug?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `builds.list`

`GET /sites/{site_id}/builds` · [docs](https://open-api.netlify.com/#tag/build/operation/listSiteBuilds)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `site_id` | path | a string | yes | The project's ID, or its domain, such as mysite.netlify.app. |
| `per_page` | query | an integer | no | 100 a page at most, and by default. |

Returns a list, each an object with `id` (a string), `deploy_id?` (a string), `sha?` (a string), `done?` (a boolean), `error?` (a string), `created_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `builds.get`

`GET /builds/{build_id}` · [docs](https://open-api.netlify.com/#tag/build/operation/getSiteBuild)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `build_id` | path | a string | yes |  |

Returns an object with `id` (a string), `deploy_id?` (a string), `sha?` (a string), `done?` (a boolean), `error?` (a string), `created_at?` (a string).

### `builds.create`

`POST /sites/{site_id}/builds` · [docs](https://open-api.netlify.com/#tag/build/operation/createSiteBuild)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `site_id` | path | a string | yes | The project's ID, or its domain, such as mysite.netlify.app. |
| `draft` | query | `true` | yes | Fixed to true: a draft deploy is never published. |
| `branch` | query | a string | no |  |
| `commit_sha` | query | a string | no | The commit to build; the head of the branch when left out. |
| `clear_cache` | query | a boolean | no |  |
| `title` | query | a string | no |  |

Returns an object with `id` (a string), `deploy_id?` (a string), `sha?` (a string), `done?` (a boolean), `error?` (a string), `created_at?` (a string).
