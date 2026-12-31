# Ayrshare

Generated from [`src/catalogue/ayrshare.ts`](../../src/catalogue/ayrshare.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.ayrshare.com/docs/apis/overview>
- Import: `import { ayrshare } from '0-integrations/catalogue/ayrshare'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.ayrshare.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | The API Key of your Primary Profile, on the API Key page of the Ayrshare dashboard. New accounts need a paid plan: Premium, or Launch, whose 28-day free trial takes a card. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /user` · [docs](<https://www.ayrshare.com/docs/apis/user/profile-details>)

Returns `{ activeSocialAccounts?: string[]; displayNames?: { platform: string; id?: unknown; displayName?: string; username?: string; profileUrl?: string; created?: string }[] }`.

### `api.posts.list(…)`

`GET /history` · [docs](<https://www.ayrshare.com/docs/apis/history/get-history>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 25 by default, at most 1000. |
| `lastDays` | query | `integer` | no | The last n days by publish date, 30 by default; 0 for every post. |
| `status` | query | `string` (`success`, `error`, `processing`, `pending`, `paused`, `deleted`, `awaiting approval`) | no |  |

Returns `{ history: { id: string; post?: string; status?: string; platforms?: string[]; type?: string; created?: string; scheduleDate?: unknown; postIds?: unknown }[] }`.

### `api.posts.get(…)`

`GET /post/{id}` · [docs](<https://www.ayrshare.com/docs/apis/post/get-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The Ayrshare Post ID. |

Returns `{ id: string; post?: string; status?: string; platforms?: string[]; type?: string; created?: string; scheduleDate?: unknown; postIds?: unknown }`.

### `api.posts.create(…)`

`POST /post` · [docs](<https://www.ayrshare.com/docs/apis/post/post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `post` | body | `string` | yes | The post's text; an empty string for none. |
| `platforms` | body | `string[]` | yes | The linked networks to post to: bluesky, facebook, gmb, instagram, linkedin, pinterest, reddit, snapchat, telegram, threads, tiktok, twitter, youtube, or all; twitter needs two headers this entry does not send. |
| `requiresApproval` | body | `true` | yes |  |
| `notes` | body | `string` | no | For reference only; returned by the history. |
| `idempotencyKey` | body | `string` | no | A unique id: a duplicate is refused. |

Returns provider response as-is (or `null` when empty).

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotencyKey`.
