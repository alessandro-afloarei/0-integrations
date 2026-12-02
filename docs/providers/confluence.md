# Confluence

Generated from [`src/catalogue/confluence.ts`](../../src/catalogue/confluence.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `confluence`, imported from `0-integrations/catalogue/confluence`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/
- Base URL: `https://api.atlassian.com/ex/confluence/{cloudId}`

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`.

- Scopes asked: `read:page:confluence`, `write:page:confluence`, `read:space:confluence`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

```ts
import { confluence } from '0-integrations/catalogue/confluence';

// In integrations({ ... }):
entries: [confluence],
oauth: { confluence: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/confluence; the person starts with a form posted to https://app.example.com/api/integrations/connect/confluence.
const api = await app.open(confluence, connectionId, owner);
const answer = await api?.pages.list();
```

## Operations

A key ending in `?` may be missing or null.

### `pages.list`

`GET /wiki/api/v2/pages` · [docs](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `space-id` | query | a string | no | Space ids, comma-separated. |
| `cursor` | query | a string | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | an integer | no | 25 by default, 1 to 250. |

Returns an object with `results` (a list, each an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string))), `_links?` (an object with `next?` (a string)).

### `pages.get`

`GET /wiki/api/v2/pages/{pageId}` · [docs](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | an integer | yes | The page's id, as a number. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)), or null when it is not found.

### `pages.create`

`POST /wiki/api/v2/pages` · [docs](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | body | a string | yes |  |
| `status` | body | a string, one of `current`, `draft` | no | current (published, the default) or draft. |
| `title` | body | a string | no | Required unless the status is draft. |
| `parentId` | body | a string | no | The parent page; the space's homepage when left out. |
| `body` | body | any JSON value | no | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)).

### `pages.update`

`PUT /wiki/api/v2/pages/{pageId}` · [docs](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-put)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | an integer | yes | The page's id, as a number. |
| `id` | body | a string | yes | The page's id, as in the path. |
| `status` | body | `current` | yes | Publishes the content as the next version; on a trashed or deleted page, restores it to current and leaves its content as it was. |
| `title` | body | a string | yes |  |
| `body` | body | any JSON value | yes | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |
| `version` | body | an object with `number` (an integer), `message?` (a string) | yes | The current version number plus one. |

Returns an object with `id` (a string), `status?` (a string), `title?` (a string), `spaceId?` (a string), `parentId?` (a string), `createdAt?` (a string), `version?` (an object with `number?` (an integer), `createdAt?` (a string)), `_links?` (an object with `webui?` (a string)).

### `spaces.list`

`GET /wiki/api/v2/spaces` · [docs](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | a string | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | an integer | no | 25 by default, 1 to 250. |

Returns an object with `results` (a list, each an object with `id` (a string), `key?` (a string), `name?` (a string), `status?` (a string), `createdAt?` (a string), `_links?` (an object with `webui?` (a string))), `_links?` (an object with `next?` (a string)).
