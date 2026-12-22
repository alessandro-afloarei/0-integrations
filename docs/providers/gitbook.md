# GitBook

Generated from [`src/catalogue/gitbook.ts`](../../src/catalogue/gitbook.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://gitbook.com/docs/developers/gitbook-api/authentication>
- Import: `import { gitbook } from '0-integrations/catalogue/gitbook'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.gitbook.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | From Developer settings in your GitBook account. Read only is enough; the token can do what your account can, and its IP rules, if any, must allow the app. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.pages.list(…)`

`GET /spaces/{spaceId}/content/pages` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/list-all-pages-in-a-space-with-their-hierarchy-and-metadata>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `spaceId` | path | `string` | yes |

Returns `{ pages: { id: string; title: string; type?: string; path?: string; urls?: { app?: string }; createdAt?: string; updatedAt?: string }[] }`.

### `api.pages.get(…)`

`GET /spaces/{spaceId}/content/page/{pageId}` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/get-a-single-page-from-a-space-by-its-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `spaceId` | path | `string` | yes |
| `pageId` | path | `string` | yes |

Returns `{ id: string; title: string; type?: string; path?: string; urls?: { app?: string }; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.spaces.list(…)`

`GET /orgs/{organizationId}/spaces` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/list-all-spaces-in-an-organization>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `organizationId` | path | `string` | yes |
| `limit` | query | `number` | no |

Yields `{ id: string; title: string; visibility: string; organization: string; urls: { app: string }; createdAt: string; updatedAt: string }`.

Paged (`cursor`), read with `for await`.
