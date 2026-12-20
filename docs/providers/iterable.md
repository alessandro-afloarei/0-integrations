# Iterable

Generated from [`src/catalogue/iterable.ts`](../../src/catalogue/iterable.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.iterable.com/api/docs>
- Import: `import { iterable } from '0-integrations/catalogue/iterable'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data center | the user | `api.iterable.com` | `api.iterable.com`, `api.eu.iterable.com` | Where the project is hosted: api.iterable.com in the US, api.eu.iterable.com in the EU. |
| `apiKey` | API key | the user, secret |  |  | A Server-side API key of the project (a Read-only key reads lists and campaigns but cannot get or write users), not a key that requires a JWT Authorization header. The key reads the project's lists to sign in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /api/lists` · [docs](<https://api.iterable.com/api-docs>)

Returns `{ lists: { id: integer; name?: string; listType?: string; description?: string; createdAt?: integer }[] }`.

### `api.users.get(…)`

`GET /api/users/{email}` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | path | `string` | yes | The user's email address. |

Returns `{ user?: { email: string; userId?: string; dataFields?: unknown } }`.

### `api.users.create(…)`

`POST /api/users/update` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | no |  |
| `userId` | body | `string` | no |  |
| `dataFields` | body | `unknown` | no | The data stored on the user profile; merged, so missing fields are kept. |
| `mergeNestedObjects` | body | `boolean` | no |  |
| `preferUserId` | body | `boolean` | no | Creates a user whose new userId the request names (email-based projects). |

Require at least one set: `email`; or `userId`.

Returns `{ code: string; msg: string }`.

### `api.subscriptions.create(…)`

`POST /api/lists/subscribe` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | body | `integer` | yes |  |
| `subscribers` | body | `{ email?: string; userId?: string; dataFields?: unknown }[]` | yes | Each subscriber names an email or a userId, as the project identifies users; no page says whether this re-subscribes a person who unsubscribed. |
| `updateExistingUsersOnly` | body | `boolean` | no | true skips users who do not exist yet (userID-based and hybrid projects). |

Returns `{ successCount: integer; failCount: integer }`.

### `api.events.create(…)`

`POST /api/events/track` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | `string` | yes |  |
| `email` | body | `string` | no |  |
| `userId` | body | `string` | no |  |
| `dataFields` | body | `unknown` | no |  |
| `createdAt` | body | `integer` | no | When the event happened, a Unix timestamp; the time received by default. |
| `id` | body | `string` | no | An event of that id is updated. |

Require at least one set: `email`; or `userId`.

Returns `{ code: string; msg: string }`.

### `api.campaigns.list(…)`

`GET /api/campaigns` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | yes | Campaigns a page, at most 1000. It turns paging on: a project may answer every campaign without it. |
| `sort` | query | `string` | no | id, name, createdAt, updatedAt or startAt, - first for descending. |

Yields `{ id: number; name?: string; campaignState?: string; type?: string; messageMedium?: string; createdAt?: integer; updatedAt?: integer; startAt?: integer }`.

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /api/campaigns/{id}` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: number; name?: string; campaignState?: string; type?: string; messageMedium?: string; createdAt?: integer; updatedAt?: integer; startAt?: integer }` (or `null` on 404).

### `api.campaigns.create(…)`

`POST /api/campaigns/create` · [docs](<https://api.iterable.com/api-docs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `templateId` | body | `number` | yes | The campaign gets a copy of this template. |
| `listIds` | body | `integer[]` | yes | The lists the campaign is for (a blast campaign). |
| `scheduleSend` | body | `false` | yes | false: the campaign is created without being scheduled. |
| `suppressionListIds` | body | `integer[]` | no | Global suppression lists are not added on their own. |

Returns `{ campaignId: number }`.

## Webhook

Header `authorization` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/iterable`.
