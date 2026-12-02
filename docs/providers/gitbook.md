# GitBook

Generated from [`src/catalogue/gitbook.ts`](../../src/catalogue/gitbook.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://gitbook.com/docs/developers/gitbook-api/authentication>
- Id: `gitbook`, imported from `0-integrations/catalogue/gitbook`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.gitbook.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | From Developer settings in your GitBook account. Read only is enough; the token can do what your account can, and its IP rules, if any, must allow the app. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.pages.list(…)`

`GET /spaces/{spaceId}/content/pages` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/list-all-pages-in-a-space-with-their-hierarchy-and-metadata>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | path | a string | yes |  |

Returns an object with `pages` (a list, each an object with `id` (a string), `title` (a string), `type?` (a string), `path?` (a string), `urls?` (an object with `app?` (a string)), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.pages.get(…)`

`GET /spaces/{spaceId}/content/page/{pageId}` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/space-content/get-a-single-page-from-a-space-by-its-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `spaceId` | path | a string | yes |  |
| `pageId` | path | a string | yes |  |

Returns an object with `id` (a string), `title` (a string), `type?` (a string), `path?` (a string), `urls?` (an object with `app?` (a string)), `createdAt?` (a string), `updatedAt?` (a string), or `null` when it is not found.

### `api.spaces.list(…)`

`GET /orgs/{organizationId}/spaces` · [docs](<https://gitbook.com/docs/developers/gitbook-api/api-reference/spaces/list-all-spaces-in-an-organization>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | path | a string | yes |  |
| `limit` | query | a number | no |  |

Yields each record: an object with `id` (a string), `title` (a string), `visibility` (a string), `organization` (a string), `urls` (an object with `app` (a string)), `createdAt` (a string), `updatedAt` (a string).

Paged (`cursor`), read with `for await`.
