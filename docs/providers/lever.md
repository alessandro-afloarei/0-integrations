# Lever

Generated from [`src/catalogue/lever.ts`](../../src/catalogue/lever.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `lever`, imported from `0-integrations/catalogue/lever`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://hire.lever.co/developer/documentation#authentication
- Base URL: `https://api.lever.co/v1`

## Sign-in

### OAuth 2

The person consents at `https://auth.lever.co/authorize`; the code is exchanged at `https://auth.lever.co/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Lever account, which needs Lever's Data API feature: a key from Settings, Integrations and API, API Credentials, allowed the opportunities, postings, stages, users and notes endpoints. |

Before consenting, the person reads: “A Lever Super Admin authorizes it, for the whole organization. It can also read every candidate's residential address, phone numbers and links, and view and manage every opportunity's notes, changing or deleting those made through the API.”

- Scopes asked: `opportunities:read:admin`, `postings:read:admin`, `stages:read:admin`, `users:read:admin`, `notes:write:admin`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.lever.co/oauth/token`.
- Revoke: none declared.

```ts
import { lever } from '0-integrations/catalogue/lever';

// In integrations({ ... }):
entries: [lever],
oauth: { lever: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/lever; the person starts with a form posted to https://app.example.com/api/integrations/connect/lever.
const api = await app.open(lever, connectionId, owner);
const answer = await api?.opportunities.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Lever account, which needs Lever's Data API feature: a key from Settings, Integrations and API, API Credentials, allowed the opportunities, postings, stages, users and notes endpoints. |

```ts
import { lever } from '0-integrations/catalogue/lever';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(lever, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/lever.
const api = await app.open(lever, connectionId, owner);
const answer = await api?.opportunities.list();
```

## Operations

A key ending in `?` may be missing or null.

### `opportunities.list`

`GET /opportunities` · [docs](https://hire.lever.co/developer/documentation#list-all-opportunities)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `posting_id` | query | a string | no |  |
| `stage_id` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `headline?` (a string), `emails?` (a list, each a string), `stage?` (a string), `origin?` (a string), `createdAt?` (a number), `updatedAt?` (a number)).

Paged (`cursor`): a walk reads the records at `data`.

### `opportunities.get`

`GET /opportunities/{id}` · [docs](https://hire.lever.co/developer/documentation#retrieve-a-single-opportunity)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `headline?` (a string), `emails?` (a list, each a string), `stage?` (a string), `origin?` (a string), `createdAt?` (a number), `updatedAt?` (a number)), or null when it is not found.

### `postings.list`

`GET /postings` · [docs](https://hire.lever.co/developer/documentation#list-all-postings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `published`, `internal`, `closed`, `draft`, `pending`, `rejected` | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `text?` (a string), `state?` (a string), `categories?` (an object with `team?` (a string), `department?` (a string), `commitment?` (a string)), `owner?` (a string), `createdAt?` (a number), `updatedAt?` (a number), `urls?` (an object with `show?` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

### `postings.get`

`GET /postings/{id}` · [docs](https://hire.lever.co/developer/documentation#retrieve-a-single-posting)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `text?` (a string), `state?` (a string), `categories?` (an object with `team?` (a string), `department?` (a string), `commitment?` (a string)), `owner?` (a string), `createdAt?` (a number), `updatedAt?` (a number), `urls?` (an object with `show?` (a string))), or null when it is not found.

### `stages.list`

`GET /stages` · [docs](https://hire.lever.co/developer/documentation#list-all-stages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `text?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `users.list`

`GET /users` · [docs](https://hire.lever.co/developer/documentation#list-all-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `includeDeactivated` | query | a boolean | no |  |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `username?` (a string), `email?` (a string), `accessRole?` (a string), `jobTitle?` (a string), `createdAt?` (a number), `deactivatedAt?` (a number)).

Paged (`cursor`): a walk reads the records at `data`.

### `notes.create`

`POST /opportunities/{opportunity}/notes` · [docs](https://hire.lever.co/developer/documentation#create-a-note)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `opportunity` | path | a string | yes |  |
| `value` | body | a string | yes | The note. Users @-mentioned in it by username receive notifications about the note. |
| `secret` | body | `true` | yes | Seen only by users with Sensitive Information Privileges for its postings and users who have been @-mentioned. |
| `notifyFollowers` | body | `false` | yes |  |

Returns an object with `data` (an object with `noteId` (a string)).
