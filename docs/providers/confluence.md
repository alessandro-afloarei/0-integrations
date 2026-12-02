# Confluence

Generated from [`src/catalogue/confluence.ts`](../../src/catalogue/confluence.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/>
- Id: `confluence`, imported from `0-integrations/catalogue/confluence`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/confluence/{cloudId}`
- The `api` base: `https://api.atlassian.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.confluence` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/confluence`.
- Scopes asked: `read:page:confluence`, `write:page:confluence`, `read:space:confluence`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.atlassian.com/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.pages.list(…)`

`GET /wiki/api/v2/pages` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `space-id` | query | a string | no | Space ids, comma-separated. |
| `cursor` | query | a string | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | an integer | no | 25 by default, 1 to 250. |

Returns an object with `results` (a list, each an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string))), `_links?` (an object with `next?` (a string)).

### `api.pages.get(…)`

`GET /wiki/api/v2/pages/{pageId}` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | an integer | yes | The page's id, as a number. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)), or `null` when it is not found.

### `api.pages.create(…)`

`POST /wiki/api/v2/pages` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | body | a string | yes |  |
| `status` | body | a string, one of `current`, `draft` | no | current (published, the default) or draft. |
| `title` | body | a string | no | Required unless the status is draft. |
| `parentId` | body | a string | no | The parent page; the space's homepage when left out. |
| `body` | body | any JSON value | no | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)).

### `api.pages.update(…)`

`PUT /wiki/api/v2/pages/{pageId}` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-put>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | an integer | yes | The page's id, as a number. |
| `id` | body | a string | yes | The page's id, as in the path. |
| `status` | body | `current` | yes | Publishes the content as the next version; on a trashed or deleted page, restores it to current and leaves its content as it was. |
| `title` | body | a string | yes |  |
| `body` | body | any JSON value | yes | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |
| `version` | body | an object with `number` (an integer), `message?` (a string) | yes | The current version number plus one. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)).

### `api.spaces.list(…)`

`GET /wiki/api/v2/spaces` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | a string | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | an integer | no | 25 by default, 1 to 250. |

Returns an object with `results` (a list, each an object with `id` (a string), `key?` (a string), `name?` (a string), `status?` (a string), `createdAt?` (a string), `_links?` (an object with `webui?` (a string))), `_links?` (an object with `next?` (a string)).
