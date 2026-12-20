# Superhuman Docs (formerly Coda)

Generated from [`src/catalogue/coda.ts`](../../src/catalogue/coda.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.superhuman.com/developers/apis/v1#operation/whoami>
- Import: `import { coda } from '0-integrations/catalogue/coda'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://coda.io/apis/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | From My account; it is shown once. Make it with no restriction, so it can do what you can: a token restricted to a doc can call only that doc (it cannot list docs), and a read-only one cannot write. Creating a page needs a Doc Maker in the workspace. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.pages.list(…)`

`GET /docs/{docId}/pages` · [docs](<https://docs.superhuman.com/developers/apis/v1#operation/listPages>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `docId` | path | `string` | yes |
| `limit` | query | `integer` | no |

Yields `{ id: string; name: string; browserLink: string; parent?: { id: string }; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.pages.get(…)`

`GET /docs/{docId}/pages/{pageIdOrName}` · [docs](<https://docs.superhuman.com/developers/apis/v1#operation/getPage>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `docId` | path | `string` | yes |
| `pageIdOrName` | path | `string` | yes |

Returns `{ id: string; name: string; browserLink: string; parent?: { id: string }; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.pages.create(…)`

`POST /docs/{docId}/pages` · [docs](<https://docs.superhuman.com/developers/apis/v1#operation/createPage>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `docId` | path | `string` | yes |
| `name` | body | `string` | no |
| `parentPageId` | body | `string` | no |
| `pageContent` | body | `unknown` | no |

Returns provider response as-is (or `null` when empty).

### `api.pages.update(…)`

`PUT /docs/{docId}/pages/{pageIdOrName}` · [docs](<https://docs.superhuman.com/developers/apis/v1#operation/updatePage>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `docId` | path | `string` | yes |
| `pageIdOrName` | path | `string` | yes |
| `name` | body | `string` | no |
| `contentUpdate` | body | `unknown` | no |

Returns provider response as-is (or `null` when empty).

### `api.docs.list(…)`

`GET /docs` · [docs](<https://docs.superhuman.com/developers/apis/v1#operation/listDocs>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ id: string; name: string; browserLink: string; folder: { id: string }; createdAt: string; updatedAt: string }`.

Paged (`cursor`), read with `for await`.
