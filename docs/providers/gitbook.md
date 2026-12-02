# GitBook

Generated from [`src/catalogue/gitbook.ts`](../../src/catalogue/gitbook.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `gitbook`, imported from `0-integrations/catalogue/gitbook`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://gitbook.com/docs/developers/gitbook-api/authentication
- Base URL: `https://api.gitbook.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | From Developer settings in your GitBook account. Read only is enough; the token can do what your account can, and its IP rules, if any, must allow the app. |

```ts
import { gitbook } from '0-integrations/catalogue/gitbook';

// In integrations({ ... }):
entries: [gitbook],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/gitbook.
const api = await app.open(gitbook, connectionId, owner);
const answer = await api?.pages.list({ spaceId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `pages.list`

`GET /spaces/{spaceId}/content/pages` · [docs](https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/list-all-pages-in-a-space-with-their-hierarchy-and-metadata)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | path | a string | yes |  |

Returns an object with `pages` (a list, each an object with `id` (a string), `title` (a string), `type?` (a string), `path?` (a string), `urls?` (an object with `app?` (a string)), `createdAt?` (a string), `updatedAt?` (a string)).

### `pages.get`

`GET /spaces/{spaceId}/content/page/{pageId}` · [docs](https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/get-a-single-page-from-a-space-by-its-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | path | a string | yes |  |
| `pageId` | path | a string | yes |  |

Returns an object with `id` (a string), `title` (a string), `type?` (a string), `path?` (a string), `urls?` (an object with `app?` (a string)), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `spaces.list`

`GET /orgs/{organizationId}/spaces` · [docs](https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/list-all-spaces-in-an-organization)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | path | a string | yes |  |
| `limit` | query | a number | no |  |

Returns an object with `items` (a list, each an object with `id` (a string), `title` (a string), `visibility` (a string), `organization` (a string), `urls` (an object with `app` (a string)), `createdAt` (a string), `updatedAt` (a string)).

Paged (`cursor`): a walk reads the records at `items`.
