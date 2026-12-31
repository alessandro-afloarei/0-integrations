# Lever

Generated from [`src/catalogue/lever.ts`](../../src/catalogue/lever.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://hire.lever.co/developer/documentation#authentication>
- Import: `import { lever } from '0-integrations/catalogue/lever'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.lever.co/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.lever` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.lever.co/authorize`; the code is exchanged at `https://auth.lever.co/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “A Lever Super Admin authorizes it, for the whole organization. It can also read every candidate's residential address, phone numbers and links, and view and manage every opportunity's notes, changing or deleting those made through the API.”

- Redirect URI: `<baseUrl>/callback/lever`.
- Scopes: `opportunities:read:admin`, `postings:read:admin`, `stages:read:admin`, `users:read:admin`, `notes:write:admin`, `offline_access`.
- Refresh: `https://auth.lever.co/oauth/token`.
- Revoke: client-authenticated `POST https://auth.lever.co/oauth/revoke` with refresh token, else access token.

### Key

Use `signInWith(lever, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Lever account, which needs Lever's Data API feature: a key from Settings, Integrations and API, API Credentials, allowed the opportunities, postings, stages, users and notes endpoints. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://hire.lever.co/developer/documentation#list-all-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `posting_id` | query | `string` | no |  |
| `stage_id` | query | `string` | no |  |
| `updated_at_start` | query | `integer` | no | A time in milliseconds: only opportunities with any change from then on, which is more than their `updatedAt` follows. |
| `limit` | query | `integer` | no | 1 to 100, 100 by default. |

Yields `{ id: string; name?: string; headline?: string; emails?: string[]; stage?: string; origin?: string; createdAt?: number; updatedAt?: number }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_at_start`, sent as Unix milliseconds.

### `api.opportunities.get(…)`

`GET /opportunities/{id}` · [docs](<https://hire.lever.co/developer/documentation#retrieve-a-single-opportunity>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; name?: string; headline?: string; emails?: string[]; stage?: string; origin?: string; createdAt?: number; updatedAt?: number } }` (or `null` on 404).

### `api.postings.list(…)`

`GET /postings` · [docs](<https://hire.lever.co/developer/documentation#list-all-postings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | `string` (`published`, `internal`, `closed`, `draft`, `pending`, `rejected`) | no |  |
| `limit` | query | `integer` | no | 1 to 100, 100 by default. |

Yields `{ id: string; text?: string; state?: string; categories?: { team?: string; department?: string; commitment?: string }; owner?: string; createdAt?: number; updatedAt?: number; urls?: { show?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.postings.get(…)`

`GET /postings/{id}` · [docs](<https://hire.lever.co/developer/documentation#retrieve-a-single-posting>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; text?: string; state?: string; categories?: { team?: string; department?: string; commitment?: string }; owner?: string; createdAt?: number; updatedAt?: number; urls?: { show?: string } } }` (or `null` on 404).

### `api.stages.list(…)`

`GET /stages` · [docs](<https://hire.lever.co/developer/documentation#list-all-stages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 100 by default. |

Yields `{ id: string; text?: string }`.

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://hire.lever.co/developer/documentation#list-all-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `includeDeactivated` | query | `boolean` | no |  |
| `limit` | query | `integer` | no | 1 to 100, 100 by default. |

Yields `{ id: string; name?: string; username?: string; email?: string; accessRole?: string; jobTitle?: string; createdAt?: number; deactivatedAt?: number }`.

Paged (`cursor`), read with `for await`.

### `api.notes.create(…)`

`POST /opportunities/{opportunity}/notes` · [docs](<https://hire.lever.co/developer/documentation#create-a-note>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `opportunity` | path | `string` | yes |  |
| `value` | body | `string` | yes | The note. Users @-mentioned in it by username receive notifications about the note. |
| `secret` | body | `true` | yes | Seen only by users with Sensitive Information Privileges for its postings and users who have been @-mentioned. |
| `notifyFollowers` | body | `false` | yes |  |

Returns `{ data: { noteId: string } }`.
