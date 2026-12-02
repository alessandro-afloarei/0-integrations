# Help Scout Docs

Generated from [`src/catalogue/helpscoutdocs.ts`](../../src/catalogue/helpscoutdocs.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `helpscoutdocs`, imported from `0-integrations/catalogue/helpscoutdocs`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.helpscout.com/docs-api/
- Base URL: `https://docsapi.helpscout.net/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Docs API key | the person, secret |  |  | For your own Help Scout account: Help Scout's terms limit API use to your own internal business, and the Free plan does not include API access. Your Docs API key is under Your Profile > Security and Access; it shows only with the "Docs: Create new, edit settings & Collections" permission. It acts as you, within your role, and can also create, change and delete sites, collections, categories, redirects and articles, upload files and change site restrictions. |

```ts
import { helpscoutdocs } from '0-integrations/catalogue/helpscoutdocs';

// In integrations({ ... }):
entries: [helpscoutdocs],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/helpscoutdocs.
const api = await app.open(helpscoutdocs, connectionId, owner);
const answer = await api?.articles.list({ collectionId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `articles.list`

`GET /collections/{collectionId}/articles` · [docs](https://developer.helpscout.com/docs-api/articles/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | path | a string | yes |  |
| `pageSize` | query | an integer | no | 50 by default, at most 100. |

Returns an object with `articles` (an object with `items` (a list, each an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`page`): a walk reads the records at `articles.items`.

### `articles.search`

`GET /search/articles` · [docs](https://developer.helpscout.com/docs-api/articles/search/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes |  |
| `collectionId` | query | a string | no |  |

Returns an object with `articles` (an object with `items` (a list, each an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `url?` (a string))).

Paged (`page`): a walk reads the records at `articles.items`.

### `articles.get`

`GET /articles/{id}` · [docs](https://developer.helpscout.com/docs-api/articles/get/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The article's id or number. |

Returns an object with `article` (an object with `id` (a string), `number?` (an integer), `collectionId?` (a string), `status?` (a string), `name?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), or null when it is not found.

### `articles.create`

`POST /articles` · [docs](https://developer.helpscout.com/docs-api/articles/create/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | body | a string | yes |  |
| `name` | body | a string | yes | Unique in its collection. |
| `slug` | body | a string | no |  |
| `categories` | body | a list, each a string | no | Category ids. |
| `text` | body | a string | yes | Plain text or HTML. |
| `status` | body | a string, one of `published`, `notpublished` | no | published shows it on the public Docs site; notpublished keeps it in the admin. |

Returns the answer as the provider sends it: the entry declares no shape.

### `articles.update`

`PUT /articles/{id}` · [docs](https://developer.helpscout.com/docs-api/articles/update/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The article's id or number. |
| `name` | body | a string | no | Unique in its collection. |
| `slug` | body | a string | no |  |
| `categories` | body | a list, each a string | no | Category ids. |
| `text` | body | a string | no | Plain text or HTML; on a published article it deletes its saved draft. |
| `status` | body | a string, one of `published`, `notpublished` | no | published shows it on the public Docs site; notpublished keeps it in the admin. Publishing deletes the article's saved draft. |

Returns the answer as the provider sends it: the entry declares no shape.

### `collections.list`

`GET /collections` · [docs](https://developer.helpscout.com/docs-api/collections/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `siteId` | query | a string | no | One site's collections; all without it. |

Returns an object with `collections` (an object with `items` (a list, each an object with `id` (a string), `siteId?` (a string), `number?` (an integer), `name?` (a string), `visibility?` (a string), `publicUrl?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`page`): a walk reads the records at `collections.items`.
