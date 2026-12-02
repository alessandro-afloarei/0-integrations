# Guru

Generated from [`src/catalogue/guru.ts`](../../src/catalogue/guru.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `guru`, imported from `0-integrations/catalogue/guru`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.getguru.com/docs/getting-started
- Base URL: `https://api.getguru.com/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `username` | Guru username | the person |  |  |  |
| `userToken` | User token | the person, secret |  |  | A user token (a collection token is read-only): under Manage, then Apps & Integrations, then API Access, choose Generate User Token. Only an Admin, or a role with Manage Apps & Integrations, can make one; it does what its user can. |

```ts
import { guru } from '0-integrations/catalogue/guru';

// In integrations({ ... }):
entries: [guru],

// The person's form posts { secret: { userToken }, values: { username } } to https://app.example.com/api/integrations/connect/guru.
const api = await app.open(guru, connectionId, owner);
const answer = await api?.cards.search();
```

## Operations

A key ending in `?` may be missing or null.

### `cards.search`

`GET /search/query` · [docs](https://developer.getguru.com/reference/getv1searchquerysearch)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no |  |
| `maxResults` | query | an integer | no |  |

Returns a list, each an object with `id` (a string), `preferredPhrase` (a string), `verificationState?` (a string), `collection?` (an object with `id?` (a string)), `lastModified?` (a string), `content?` (a string), `shareStatus?` (a string), `tags?` (a list, each any JSON value).

### `cards.get`

`GET /cards/{cardId}/extended` · [docs](https://developer.getguru.com/reference/getv1cardsgetextendedfact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cardId` | path | a string | yes |  |

Returns an object with `id` (a string), `preferredPhrase` (a string), `verificationState?` (a string), `collection?` (an object with `id?` (a string)), `lastModified?` (a string), `content?` (a string), `shareStatus?` (a string), `tags?` (a list, each any JSON value), or null when it is not found.

### `cards.create`

`POST /cards/extended` · [docs](https://developer.getguru.com/reference/postv1cardscreateextendedfact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `preferredPhrase` | body | a string | yes |  |
| `content` | body | a string | yes |  |
| `shareStatus` | body | a string, one of `PRIVATE`, `TEAM`, `PUBLIC` | no |  |
| `collection` | body | an object with `id` (a string) | no |  |

Returns an object with `id` (a string), `preferredPhrase` (a string), `verificationState?` (a string), `collection?` (an object with `id?` (a string)), `lastModified?` (a string), `content?` (a string), `shareStatus?` (a string), `tags?` (a list, each any JSON value).

### `cards.update`

`PUT /cards/{cardId}/extended` · [docs](https://developer.getguru.com/reference/putv1cardsupdateextendedfact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cardId` | path | a string | yes |  |
| `preferredPhrase` | body | a string | yes |  |
| `content` | body | a string | yes |  |
| `shareStatus` | body | a string, one of `PRIVATE`, `TEAM`, `PUBLIC` | no |  |
| `tags` | body | a list, each any JSON value | no |  |

Returns an object with `id` (a string), `preferredPhrase` (a string), `verificationState?` (a string), `collection?` (an object with `id?` (a string)), `lastModified?` (a string), `content?` (a string), `shareStatus?` (a string), `tags?` (a list, each any JSON value).

### `collections.list`

`GET /collections` · [docs](https://developer.getguru.com/reference/getv1collectionsgetcollections)

Returns a list, each an object with `id` (a string), `name?` (a string), `slug?` (a string), `dateCreated?` (a string).
