# Ayrshare

Generated from [`src/catalogue/ayrshare.ts`](../../src/catalogue/ayrshare.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.ayrshare.com/docs/apis/overview>
- Id: `ayrshare`, imported from `0-integrations/catalogue/ayrshare`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.ayrshare.com/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | The API Key of your Primary Profile, on the API Key page of the Ayrshare dashboard. New accounts need a paid plan: Premium, or Launch, whose 28-day free trial takes a card. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /user` · [docs](<https://www.ayrshare.com/docs/apis/user/profile-details>)

Returns an object with `activeSocialAccounts?` (a list, each a string), `displayNames?` (a list, each an object with `platform` (a string), `id?` (any JSON value), `displayName?` (a string), `username?` (a string), `profileUrl?` (a string), `created?` (a string)).

### `api.posts.list(…)`

`GET /history` · [docs](<https://www.ayrshare.com/docs/apis/history/get-history>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25 by default, at most 1000. |
| `lastDays` | query | an integer | no | The last n days by publish date, 30 by default; 0 for every post. |
| `status` | query | a string, one of `success`, `error`, `processing`, `pending`, `paused`, `deleted`, `awaiting approval` | no |  |

Returns an object with `history` (a list, each an object with `id` (a string), `post?` (a string), `status?` (a string), `platforms?` (a list, each a string), `type?` (a string), `created?` (a string), `scheduleDate?` (any JSON value), `postIds?` (any JSON value)).

### `api.posts.get(…)`

`GET /post/{id}` · [docs](<https://www.ayrshare.com/docs/apis/post/get-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The Ayrshare Post ID. |

Returns an object with `id` (a string), `post?` (a string), `status?` (a string), `platforms?` (a list, each a string), `type?` (a string), `created?` (a string), `scheduleDate?` (any JSON value), `postIds?` (any JSON value).

### `api.posts.create(…)`

`POST /post` · [docs](<https://www.ayrshare.com/docs/apis/post/post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `post` | body | a string | yes | The post's text; an empty string for none. |
| `platforms` | body | a list, each a string | yes | The linked networks to post to: bluesky, facebook, gmb, instagram, linkedin, pinterest, reddit, snapchat, telegram, threads, tiktok, twitter, youtube, or all; twitter needs two headers this entry does not send. |
| `requiresApproval` | body | `true` | yes |  |
| `notes` | body | a string | no | For reference only; returned by the history. |
| `idempotencyKey` | body | a string | no | A unique id: a duplicate is refused. |

Returns the answer as the provider sends it, or `null` when it is empty.
