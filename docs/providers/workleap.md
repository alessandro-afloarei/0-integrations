# Workleap

Generated from [`src/catalogue/workleap.ts`](../../src/catalogue/workleap.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `workleap`, imported from `0-integrations/catalogue/workleap`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.api.workleap.com/docs/getting-started.md
- Base URL: `https://api.workleap.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An administrator creates it in Settings, then API: Global scope, so it reaches both APIs. |

```ts
import { workleap } from '0-integrations/catalogue/workleap';

// In integrations({ ... }):
entries: [workleap],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/workleap.
const api = await app.open(workleap, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`POST /public/users/search` · [docs](https://docs.api.workleap.com/reference/searchusers-1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | a string | no |  |
| `pageSize` | body | an integer | no | 20 by default. |

Returns an object with `value` (a list, each an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `name` (an object with `givenName?` (a string), `familyName?` (a string)), `displayName?` (a string), `userName?` (a string), `title?` (a string), `active?` (a boolean)).

Paged (`cursor`): a walk reads the records at `value`.

### `users.get`

`GET /public/users/{userId}` · [docs](https://docs.api.workleap.com/reference/getuser-1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | a string | yes |  |

Returns an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `name` (an object with `givenName?` (a string), `familyName?` (a string)), `displayName?` (a string), `userName?` (a string), `title?` (a string), `active?` (a boolean), or null when it is not found.

### `groups.list`

`POST /public/groups/search` · [docs](https://docs.api.workleap.com/reference/searchgroups-1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | a string | no |  |
| `pageSize` | body | an integer | no | 20 by default. |

Returns an object with `value` (a list, each an object with `id` (a string), `meta` (an object with `created` (a string), `lastModified?` (a string)), `displayName?` (a string)).

Paged (`cursor`): a walk reads the records at `value`.

### `goodVibes.list`

`GET /officevibe/goodvibes` · [docs](https://docs.api.workleap.com/reference/getgoodvibes.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `isPublic` | query | `true` | yes | Always true: public GoodVibes. |
| `groupId` | query | a string | no |  |
| `senderUserId` | query | a string | no |  |
| `recipientUserId` | query | a string | no |  |
| `fromDate` | query | a string | no |  |
| `toDate` | query | a string | no |  |
| `pageSize` | query | an integer | no | 30 by default. |

Returns an object with `data` (a list, each an object with `goodVibeId` (a string), `collectionId?` (a string), `message` (a string), `senderUser` (an object with `userId` (a string), `displayName` (a string)), `recipients` (a list, each an object with `userId` (a string), `displayName` (a string)), `creationDate` (a string), `isPublic` (a boolean), `replyCount` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.
