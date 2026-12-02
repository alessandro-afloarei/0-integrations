# Ayrshare

Generated from [`src/catalogue/ayrshare.ts`](../../src/catalogue/ayrshare.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `ayrshare`, imported from `0-integrations/catalogue/ayrshare`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.ayrshare.com/docs/apis/overview
- Base URL: `https://api.ayrshare.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | The API Key of your Primary Profile, on the API Key page of the Ayrshare dashboard. New accounts need a paid plan: Premium, or Launch, whose 28-day free trial takes a card. |

```ts
import { ayrshare } from '0-integrations/catalogue/ayrshare';

// In integrations({ ... }):
entries: [ayrshare],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/ayrshare.
const api = await app.open(ayrshare, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /user` · [docs](https://www.ayrshare.com/docs/apis/user/profile-details)

Returns an object with `activeSocialAccounts?` (a list, each a string), `displayNames?` (a list, each an object with `platform` (a string), `id?` (any JSON value), `displayName?` (a string), `username?` (a string), `profileUrl?` (a string), `created?` (a string)).

### `posts.list`

`GET /history` · [docs](https://www.ayrshare.com/docs/apis/history/get-history)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25 by default, at most 1000. |
| `lastDays` | query | an integer | no | The last n days by publish date, 30 by default; 0 for every post. |
| `status` | query | a string, one of `success`, `error`, `processing`, `pending`, `paused`, `deleted`, `awaiting approval` | no |  |

Returns an object with `history` (a list, each an object with `id` (a string), `post?` (a string), `status?` (a string), `platforms?` (a list, each a string), `type?` (a string), `created?` (a string), `scheduleDate?` (any JSON value), `postIds?` (any JSON value)).

### `posts.get`

`GET /post/{id}` · [docs](https://www.ayrshare.com/docs/apis/post/get-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The Ayrshare Post ID. |

Returns an object with `id` (a string), `post?` (a string), `status?` (a string), `platforms?` (a list, each a string), `type?` (a string), `created?` (a string), `scheduleDate?` (any JSON value), `postIds?` (any JSON value).

### `posts.create`

`POST /post` · [docs](https://www.ayrshare.com/docs/apis/post/post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `post` | body | a string | yes | The post's text; an empty string for none. |
| `platforms` | body | a list, each a string | yes | The linked networks to post to: bluesky, facebook, gmb, instagram, linkedin, pinterest, reddit, snapchat, telegram, threads, tiktok, twitter, youtube, or all; twitter needs two headers this entry does not send. |
| `requiresApproval` | body | `true` | yes |  |
| `notes` | body | a string | no | For reference only; returned by the history. |
| `idempotencyKey` | body | a string | no | A unique id: a duplicate is refused. |

Returns the answer as the provider sends it: the entry declares no shape.
