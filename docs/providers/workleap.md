# Workleap

Generated from [`src/catalogue/workleap.ts`](../../src/catalogue/workleap.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.api.workleap.com/docs/getting-started.md>
- Id: `workleap`, imported from `0-integrations/catalogue/workleap`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.workleap.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `workleap-subscription-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An administrator creates it in Settings, then API: Global scope, so it reaches both APIs. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`POST /public/users/search` · [docs](<https://docs.api.workleap.com/reference/searchusers-1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | a string | no |  |
| `pageSize` | body | an integer | no | 20 by default. |

Yields each record: an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `name` (an object with `givenName?` (a string), `familyName?` (a string)), `displayName?` (a string), `userName?` (a string), `title?` (a string), `active?` (a boolean).

Paged (`cursor`), read with `for await`.

### `api.users.get(…)`

`GET /public/users/{userId}` · [docs](<https://docs.api.workleap.com/reference/getuser-1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | a string | yes |  |

Returns an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `name` (an object with `givenName?` (a string), `familyName?` (a string)), `displayName?` (a string), `userName?` (a string), `title?` (a string), `active?` (a boolean), or `null` when it is not found.

### `api.groups.list(…)`

`POST /public/groups/search` · [docs](<https://docs.api.workleap.com/reference/searchgroups-1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | a string | no |  |
| `pageSize` | body | an integer | no | 20 by default. |

Yields each record: an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `displayName?` (a string).

Paged (`cursor`), read with `for await`.

### `api.goodVibes.list(…)`

`GET /officevibe/goodvibes` · [docs](<https://docs.api.workleap.com/reference/getgoodvibes.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `isPublic` | query | `true` | yes | Always true: public GoodVibes. |
| `groupId` | query | a string | no |  |
| `senderUserId` | query | a string | no |  |
| `recipientUserId` | query | a string | no |  |
| `fromDate` | query | a string | no |  |
| `toDate` | query | a string | no |  |
| `pageSize` | query | an integer | no | 30 by default. |

Yields each record: an object with `goodVibeId` (a string), `collectionId?` (a string), `message` (a string), `senderUser` (an object with `userId` (a string), `displayName` (a string)), `recipients` (a list, each an object with `userId` (a string), `displayName` (a string)), `creationDate` (a string), `isPublic` (a boolean), `replyCount` (an integer).

Paged (`cursor`), read with `for await`.
