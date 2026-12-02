# Superhuman Docs (formerly Coda)

Generated from [`src/catalogue/coda.ts`](../../src/catalogue/coda.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `coda`, imported from `0-integrations/catalogue/coda`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.superhuman.com/developers/apis/v1#operation/whoami
- Base URL: `https://coda.io/apis/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | From My account; it is shown once. Make it with no restriction, so it can do what you can: a token restricted to a doc can call only that doc (it cannot list docs), and a read-only one cannot write. Creating a page needs a Doc Maker in the workspace. |

```ts
import { coda } from '0-integrations/catalogue/coda';

// In integrations({ ... }):
entries: [coda],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/coda.
const api = await app.open(coda, connectionId, owner);
const answer = await api?.pages.list({ docId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `pages.list`

`GET /docs/{docId}/pages` · [docs](https://docs.superhuman.com/developers/apis/v1#operation/listPages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `docId` | path | a string | yes |  |
| `limit` | query | an integer | no |  |

Returns an object with `items` (a list, each an object with `id` (a string), `name` (a string), `browserLink` (a string), `parent?` (an object with `id` (a string)), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `pages.get`

`GET /docs/{docId}/pages/{pageIdOrName}` · [docs](https://docs.superhuman.com/developers/apis/v1#operation/getPage)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `docId` | path | a string | yes |  |
| `pageIdOrName` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `browserLink` (a string), `parent?` (an object with `id` (a string)), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `pages.create`

`POST /docs/{docId}/pages` · [docs](https://docs.superhuman.com/developers/apis/v1#operation/createPage)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `docId` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `parentPageId` | body | a string | no |  |
| `pageContent` | body | any JSON value | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `pages.update`

`PUT /docs/{docId}/pages/{pageIdOrName}` · [docs](https://docs.superhuman.com/developers/apis/v1#operation/updatePage)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `docId` | path | a string | yes |  |
| `pageIdOrName` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `contentUpdate` | body | any JSON value | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `docs.list`

`GET /docs` · [docs](https://docs.superhuman.com/developers/apis/v1#operation/listDocs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns an object with `items` (a list, each an object with `id` (a string), `name` (a string), `browserLink` (a string), `folder` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)).

Paged (`cursor`): a walk reads the records at `items`.
