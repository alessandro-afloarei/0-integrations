# Netlify

Generated from [`src/catalogue/netlify.ts`](../../src/catalogue/netlify.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#authentication>
- Import: `import { netlify } from '0-integrations/catalogue/netlify'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.netlify.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own Netlify account: Netlify requires OAuth 2 of a public integration that others use, which this connection does not offer. Create it under Applications, Personal access tokens, with an expiration date. No scope is chosen for it: it acts as your Netlify user in the API. In a team that requires SAML single sign-on, tick Allow access to my SAML-based Netlify team, or the team denies it. Resetting your password ends it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.sites.list(…)`

`GET /sites` · [docs](<https://open-api.netlify.com/#tag/site/operation/listSites>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 100 a page at most, and by default. |
| `name` | query | `string` | no |  |
| `filter` | query | `string` (`all`, `owner`, `guest`) | no |  |

Yields `{ id: string; name?: string; state?: string; url?: string; admin_url?: string; account_slug?: string; created_at?: string; updated_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.builds.list(…)`

`GET /sites/{site_id}/builds` · [docs](<https://open-api.netlify.com/#tag/build/operation/listSiteBuilds>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `site_id` | path | `string` | yes | The project's ID, or its domain, such as mysite.netlify.app. |
| `per_page` | query | `integer` | no | 100 a page at most, and by default. |

Yields `{ id: string; deploy_id?: string; sha?: string; done?: boolean; error?: string; created_at?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.builds.get(…)`

`GET /builds/{build_id}` · [docs](<https://open-api.netlify.com/#tag/build/operation/getSiteBuild>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `build_id` | path | `string` | yes |

Returns `{ id: string; deploy_id?: string; sha?: string; done?: boolean; error?: string; created_at?: string }`.

### `api.builds.create(…)`

`POST /sites/{site_id}/builds` · [docs](<https://open-api.netlify.com/#tag/build/operation/createSiteBuild>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `site_id` | path | `string` | yes | The project's ID, or its domain, such as mysite.netlify.app. |
| `draft` | query | `true` | yes | Fixed to true: a draft deploy is never published. |
| `branch` | query | `string` | no |  |
| `commit_sha` | query | `string` | no | The commit to build; the head of the branch when left out. |
| `clear_cache` | query | `boolean` | no |  |
| `title` | query | `string` | no |  |

Returns `{ id: string; deploy_id?: string; sha?: string; done?: boolean; error?: string; created_at?: string }`.

## Webhook

JWT (HS256): `x-webhook-signature` holds the signed JWT with SHA-256 hex digest in `sha256` and issuer `netlify`; secret is the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/netlify`.
