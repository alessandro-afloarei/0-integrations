# Help Scout Docs

Generated from [`src/catalogue/helpscoutdocs.ts`](../../src/catalogue/helpscoutdocs.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.helpscout.com/docs-api/>
- Import: `import { helpscoutdocs } from '0-integrations/catalogue/helpscoutdocs'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://docsapi.helpscout.net/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{token}` and password `X`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Docs API key | the user, secret | For your own Help Scout account: Help Scout's terms limit API use to your own internal business, and the Free plan does not include API access. Your Docs API key is under Your Profile \> Security and Access; it shows only with the "Docs: Create new, edit settings \& Collections" permission. It acts as you, within your role, and can also create, change and delete sites, collections, categories, redirects and articles, upload files and change site restrictions. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.articles.list(…)`

`GET /collections/{collectionId}/articles` · [docs](<https://developer.helpscout.com/docs-api/articles/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | path | `string` | yes |  |
| `pageSize` | query | `integer` | no | 50 by default, at most 100. |

Yields `{ id: string; number?: integer; collectionId?: string; status?: string; name?: string; publicUrl?: string; createdAt?: string; updatedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.articles.search(…)`

`GET /search/articles` · [docs](<https://developer.helpscout.com/docs-api/articles/search/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `query` | query | `string` | yes |
| `collectionId` | query | `string` | no |

Yields `{ id: string; number?: integer; collectionId?: string; status?: string; name?: string; url?: string }`.

Paged (`page`), read with `for await`.

### `api.articles.get(…)`

`GET /articles/{id}` · [docs](<https://developer.helpscout.com/docs-api/articles/get/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The article's id or number. |

Returns `{ article: { id: string; number?: integer; collectionId?: string; status?: string; name?: string; publicUrl?: string; createdAt?: string; updatedAt?: string } }` (or `null` on 404).

### `api.articles.create(…)`

`POST /articles` · [docs](<https://developer.helpscout.com/docs-api/articles/create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | body | `string` | yes |  |
| `name` | body | `string` | yes | Unique in its collection. |
| `slug` | body | `string` | no |  |
| `categories` | body | `string[]` | no | Category ids. |
| `text` | body | `string` | yes | Plain text or HTML. |
| `status` | body | `string` (`published`, `notpublished`) | no | published shows it on the public Docs site; notpublished keeps it in the admin. |

Returns provider response as-is (or `null` when empty).

### `api.articles.update(…)`

`PUT /articles/{id}` · [docs](<https://developer.helpscout.com/docs-api/articles/update/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The article's id or number. |
| `name` | body | `string` | no | Unique in its collection. |
| `slug` | body | `string` | no |  |
| `categories` | body | `string[]` | no | Category ids. |
| `text` | body | `string` | no | Plain text or HTML; on a published article it deletes its saved draft. |
| `status` | body | `string` (`published`, `notpublished`) | no | published shows it on the public Docs site; notpublished keeps it in the admin. Publishing deletes the article's saved draft. |

Returns provider response as-is (or `null` when empty).

### `api.collections.list(…)`

`GET /collections` · [docs](<https://developer.helpscout.com/docs-api/collections/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `siteId` | query | `string` | no | One site's collections; all without it. |

Yields `{ id: string; siteId?: string; number?: integer; name?: string; visibility?: string; publicUrl?: string; createdAt?: string; updatedAt?: string }`.

Paged (`page`), read with `for await`.
