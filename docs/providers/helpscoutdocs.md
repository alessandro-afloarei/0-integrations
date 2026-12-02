# Help Scout Docs

Generated from [`src/catalogue/helpscoutdocs.ts`](../../src/catalogue/helpscoutdocs.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.helpscout.com/docs-api/>
- Id: `helpscoutdocs`, imported from `0-integrations/catalogue/helpscoutdocs`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://docsapi.helpscout.net/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{token}` and password `X`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Docs API key | the person, secret |  |  | For your own Help Scout account: Help Scout's terms limit API use to your own internal business, and the Free plan does not include API access. Your Docs API key is under Your Profile \> Security and Access; it shows only with the "Docs: Create new, edit settings \& Collections" permission. It acts as you, within your role, and can also create, change and delete sites, collections, categories, redirects and articles, upload files and change site restrictions. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.articles.list(…)`

`GET /collections/{collectionId}/articles` · [docs](<https://developer.helpscout.com/docs-api/articles/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | path | a string | yes |  |
| `pageSize` | query | an integer | no | 50 by default, at most 100. |

Yields each record: an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`page`), read with `for await`.

### `api.articles.search(…)`

`GET /search/articles` · [docs](<https://developer.helpscout.com/docs-api/articles/search/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes |  |
| `collectionId` | query | a string | no |  |

Yields each record: an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `url?` (a string).

Paged (`page`), read with `for await`.

### `api.articles.get(…)`

`GET /articles/{id}` · [docs](<https://developer.helpscout.com/docs-api/articles/get/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The article's id or number. |

Returns an object with `article` (an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), or `null` when it is not found.

### `api.articles.create(…)`

`POST /articles` · [docs](<https://developer.helpscout.com/docs-api/articles/create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | body | a string | yes |  |
| `name` | body | a string | yes | Unique in its collection. |
| `slug` | body | a string | no |  |
| `categories` | body | a list, each a string | no | Category ids. |
| `text` | body | a string | yes | Plain text or HTML. |
| `status` | body | a string, one of `published`, `notpublished` | no | published shows it on the public Docs site; notpublished keeps it in the admin. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.articles.update(…)`

`PUT /articles/{id}` · [docs](<https://developer.helpscout.com/docs-api/articles/update/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The article's id or number. |
| `name` | body | a string | no | Unique in its collection. |
| `slug` | body | a string | no |  |
| `categories` | body | a list, each a string | no | Category ids. |
| `text` | body | a string | no | Plain text or HTML; on a published article it deletes its saved draft. |
| `status` | body | a string, one of `published`, `notpublished` | no | published shows it on the public Docs site; notpublished keeps it in the admin. Publishing deletes the article's saved draft. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.collections.list(…)`

`GET /collections` · [docs](<https://developer.helpscout.com/docs-api/collections/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `siteId` | query | a string | no | One site's collections; all without it. |

Yields each record: an object with `id` (a string), `siteId?` (a string), `number?` (an integer), `name?` (a string), `visibility?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`page`), read with `for await`.
