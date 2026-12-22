# Guru

Generated from [`src/catalogue/guru.ts`](../../src/catalogue/guru.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.getguru.com/docs/getting-started>
- Import: `import { guru } from '0-integrations/catalogue/guru'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getguru.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{username}` and password `{userToken}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `username` | Guru username | the user |  |
| `userToken` | User token | the user, secret | A user token (a collection token is read-only): under Manage, then Apps \& Integrations, then API Access, choose Generate User Token. Only an Admin, or a role with Manage Apps \& Integrations, can make one; it does what its user can. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.cards.search(…)`

`GET /search/query` · [docs](<https://developer.getguru.com/reference/getv1searchquerysearch>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `q` | query | `string` | no |
| `maxResults` | query | `integer` | no |

Returns `{ id: string; preferredPhrase: string; verificationState?: string; collection?: { id?: string }; lastModified?: string; content?: string; shareStatus?: string; tags?: unknown[] }[]`.

### `api.cards.get(…)`

`GET /cards/{cardId}/extended` · [docs](<https://developer.getguru.com/reference/getv1cardsgetextendedfact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `cardId` | path | `string` | yes |

Returns `{ id: string; preferredPhrase: string; verificationState?: string; collection?: { id?: string }; lastModified?: string; content?: string; shareStatus?: string; tags?: unknown[] }` (or `null` on 404).

### `api.cards.create(…)`

`POST /cards/extended` · [docs](<https://developer.getguru.com/reference/postv1cardscreateextendedfact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `preferredPhrase` | body | `string` | yes |
| `content` | body | `string` | yes |
| `shareStatus` | body | `string` (`PRIVATE`, `TEAM`, `PUBLIC`) | no |
| `collection` | body | `{ id: string }` | no |

Returns `{ id: string; preferredPhrase: string; verificationState?: string; collection?: { id?: string }; lastModified?: string; content?: string; shareStatus?: string; tags?: unknown[] }`.

### `api.cards.update(…)`

`PUT /cards/{cardId}/extended` · [docs](<https://developer.getguru.com/reference/putv1cardsupdateextendedfact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `cardId` | path | `string` | yes |
| `preferredPhrase` | body | `string` | yes |
| `content` | body | `string` | yes |
| `shareStatus` | body | `string` (`PRIVATE`, `TEAM`, `PUBLIC`) | no |
| `tags` | body | `unknown[]` | no |

Returns `{ id: string; preferredPhrase: string; verificationState?: string; collection?: { id?: string }; lastModified?: string; content?: string; shareStatus?: string; tags?: unknown[] }`.

### `api.collections.list(…)`

`GET /collections` · [docs](<https://developer.getguru.com/reference/getv1collectionsgetcollections>)

Returns `{ id: string; name?: string; slug?: string; dateCreated?: string }[]`.
