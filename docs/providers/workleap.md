# Workleap

Generated from [`src/catalogue/workleap.ts`](../../src/catalogue/workleap.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.api.workleap.com/docs/getting-started.md>
- Import: `import { workleap } from '0-integrations/catalogue/workleap'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.workleap.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `workleap-subscription-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An administrator creates it in Settings, then API: Global scope, so it reaches both APIs. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`POST /public/users/search` · [docs](<https://docs.api.workleap.com/reference/searchusers-1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | `string` | no |  |
| `pageSize` | body | `integer` | no | 20 by default. |

Yields `{ id: string; meta: { created: string; lastModified?: string }; name: { givenName?: string; familyName?: string }; displayName?: string; userName?: string; title?: string; active?: boolean }`.

Paged (`cursor`), read with `for await`.

### `api.users.get(…)`

`GET /public/users/{userId}` · [docs](<https://docs.api.workleap.com/reference/getuser-1.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `userId` | path | `string` | yes |

Returns `{ id: string; meta: { created: string; lastModified?: string }; name: { givenName?: string; familyName?: string }; displayName?: string; userName?: string; title?: string; active?: boolean }` (or `null` on 404).

### `api.groups.list(…)`

`POST /public/groups/search` · [docs](<https://docs.api.workleap.com/reference/searchgroups-1.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | body | `string` | no |  |
| `pageSize` | body | `integer` | no | 20 by default. |

Yields `{ id: string; meta: { created: string; lastModified?: string }; displayName?: string }`.

Paged (`cursor`), read with `for await`.

### `api.goodVibes.list(…)`

`GET /officevibe/goodvibes` · [docs](<https://docs.api.workleap.com/reference/getgoodvibes.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `isPublic` | query | `true` | yes | Always true: public GoodVibes. |
| `groupId` | query | `string` | no |  |
| `senderUserId` | query | `string` | no |  |
| `recipientUserId` | query | `string` | no |  |
| `fromDate` | query | `string` | no |  |
| `toDate` | query | `string` | no |  |
| `pageSize` | query | `integer` | no | 30 by default. |

Yields `{ goodVibeId: string; collectionId?: string; message: string; senderUser: { userId: string; displayName: string }; recipients: { userId: string; displayName: string }[]; creationDate: string; isPublic: boolean; replyCount: integer }`.

Paged (`cursor`), read with `for await`.
