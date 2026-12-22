# Confluence

Generated from [`src/catalogue/confluence.ts`](../../src/catalogue/confluence.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/confluence/oauth-2-3lo-apps/>
- Import: `import { confluence } from '0-integrations/catalogue/confluence'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/confluence/{cloudId}`
- Base `api`: `https://api.atlassian.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.confluence` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

- Redirect URI: `<baseUrl>/callback/confluence`.
- Scopes: `read:page:confluence`, `write:page:confluence`, `read:space:confluence`, `offline_access`.
- Refresh: `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.pages.list(…)`

`GET /wiki/api/v2/pages` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `space-id` | query | `string` | no | Space ids, comma-separated. |
| `cursor` | query | `string` | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | `integer` | no | 25 by default, 1 to 250. |

Returns `{ results: { id: string; status?: string; title?: string; spaceId?: string; parentId?: string; createdAt?: string; version?: { number?: integer; createdAt?: string }; _links?: { webui?: string } }[]; _links?: { next?: string } }`.

### `api.pages.get(…)`

`GET /wiki/api/v2/pages/{pageId}` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | `integer` | yes | The page's id, as a number. |

Returns `{ id: string; status?: string; title?: string; spaceId?: string; parentId?: string; createdAt?: string; version?: { number?: integer; createdAt?: string }; _links?: { webui?: string } }` (or `null` on 404).

### `api.pages.create(…)`

`POST /wiki/api/v2/pages` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | body | `string` | yes |  |
| `status` | body | `string` (`current`, `draft`) | no | current (published, the default) or draft. |
| `title` | body | `string` | no | Required unless the status is draft. |
| `parentId` | body | `string` | no | The parent page; the space's homepage when left out. |
| `body` | body | `unknown` | no | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |

Returns `{ id: string; status?: string; title?: string; spaceId?: string; parentId?: string; createdAt?: string; version?: { number?: integer; createdAt?: string }; _links?: { webui?: string } }`.

### `api.pages.update(…)`

`PUT /wiki/api/v2/pages/{pageId}` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/#api-pages-id-put>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | `integer` | yes | The page's id, as a number. |
| `id` | body | `string` | yes | The page's id, as in the path. |
| `status` | body | `"current"` | yes | Publishes the content as the next version; on a trashed or deleted page, restores it to current and leaves its content as it was. |
| `title` | body | `string` | yes |  |
| `body` | body | `unknown` | yes | The body: `{ representation, value }`, the representation `storage`, `atlas_doc_format` or `wiki`. |
| `version` | body | `{ number: integer; message?: string }` | yes | The current version number plus one. |

Returns `{ id: string; status?: string; title?: string; spaceId?: string; parentId?: string; createdAt?: string; version?: { number?: integer; createdAt?: string }; _links?: { webui?: string } }`.

### `api.spaces.list(…)`

`GET /wiki/api/v2/spaces` · [docs](<https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-space/#api-spaces-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cursor` | query | `string` | no | The `cursor` in the previous answer's `_links.next`. |
| `limit` | query | `integer` | no | 25 by default, 1 to 250. |

Returns `{ results: { id: string; key?: string; name?: string; status?: string; createdAt?: string; _links?: { webui?: string } }[]; _links?: { next?: string } }`.
