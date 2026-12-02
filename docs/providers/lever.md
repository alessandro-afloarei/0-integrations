# Lever

Generated from [`src/catalogue/lever.ts`](../../src/catalogue/lever.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://hire.lever.co/developer/documentation#authentication>
- Id: `lever`, imported from `0-integrations/catalogue/lever`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.lever.co/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.lever` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.lever.co/authorize`; the code is exchanged at `https://auth.lever.co/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “A Lever Super Admin authorizes it, for the whole organization. It can also read every candidate's residential address, phone numbers and links, and view and manage every opportunity's notes, changing or deleting those made through the API.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/lever`.
- Scopes asked: `opportunities:read:admin`, `postings:read:admin`, `stages:read:admin`, `users:read:admin`, `notes:write:admin`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.lever.co/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.lever.co/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(lever, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Lever account, which needs Lever's Data API feature: a key from Settings, Integrations and API, API Credentials, allowed the opportunities, postings, stages, users and notes endpoints. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://hire.lever.co/developer/documentation#list-all-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `posting_id` | query | a string | no |  |
| `stage_id` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `headline?` (a string), `emails?` (a list, each a string), `stage?` (a string), `origin?` (a string), `createdAt?` (a number), `updatedAt?` (a number).

Paged (`cursor`), read with `for await`.

### `api.opportunities.get(…)`

`GET /opportunities/{id}` · [docs](<https://hire.lever.co/developer/documentation#retrieve-a-single-opportunity>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `headline?` (a string), `emails?` (a list, each a string), `stage?` (a string), `origin?` (a string), `createdAt?` (a number), `updatedAt?` (a number)), or `null` when it is not found.

### `api.postings.list(…)`

`GET /postings` · [docs](<https://hire.lever.co/developer/documentation#list-all-postings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `published`, `internal`, `closed`, `draft`, `pending`, `rejected` | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Yields each record: an object with `id` (a string), `text?` (a string), `state?` (a string), `categories?` (an object with `team?` (a string), `department?` (a string), `commitment?` (a string)), `owner?` (a string), `createdAt?` (a number), `updatedAt?` (a number), `urls?` (an object with `show?` (a string)).

Paged (`cursor`), read with `for await`.

### `api.postings.get(…)`

`GET /postings/{id}` · [docs](<https://hire.lever.co/developer/documentation#retrieve-a-single-posting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `text?` (a string), `state?` (a string), `categories?` (an object with `team?` (a string), `department?` (a string), `commitment?` (a string)), `owner?` (a string), `createdAt?` (a number), `updatedAt?` (a number), `urls?` (an object with `show?` (a string))), or `null` when it is not found.

### `api.stages.list(…)`

`GET /stages` · [docs](<https://hire.lever.co/developer/documentation#list-all-stages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Yields each record: an object with `id` (a string), `text?` (a string).

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://hire.lever.co/developer/documentation#list-all-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `includeDeactivated` | query | a boolean | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `username?` (a string), `email?` (a string), `accessRole?` (a string), `jobTitle?` (a string), `createdAt?` (a number), `deactivatedAt?` (a number).

Paged (`cursor`), read with `for await`.

### `api.notes.create(…)`

`POST /opportunities/{opportunity}/notes` · [docs](<https://hire.lever.co/developer/documentation#create-a-note>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `opportunity` | path | a string | yes |  |
| `value` | body | a string | yes | The note. Users @-mentioned in it by username receive notifications about the note. |
| `secret` | body | `true` | yes | Seen only by users with Sensitive Information Privileges for its postings and users who have been @-mentioned. |
| `notifyFollowers` | body | `false` | yes |  |

Returns an object with `data` (an object with `noteId` (a string)).
