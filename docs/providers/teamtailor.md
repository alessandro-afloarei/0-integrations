# Teamtailor

Generated from [`src/catalogue/teamtailor.ts`](../../src/catalogue/teamtailor.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `teamtailor`, imported from `0-integrations/catalogue/teamtailor`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.teamtailor.com/
- Base URL: `https://{host}/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Region | the person | `api.teamtailor.com` | `api.teamtailor.com`, `api.na.teamtailor.com` | Where the account's data is stored: api.teamtailor.com for the EU stack, api.na.teamtailor.com for the NA stack. |
| `apiKey` | API key | the person, secret |  |  | From Settings > Integrations > API keys: an Admin key with read access (candidates, applications, stages and users need Admin). |

```ts
import { teamtailor } from '0-integrations/catalogue/teamtailor';

// In integrations({ ... }):
entries: [teamtailor],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/teamtailor.
const api = await app.open(teamtailor, connectionId, owner);
const answer = await api?.jobs.list();
```

## Operations

A key ending in `?` may be missing or null.

### `jobs.list`

`GET /jobs` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | a string, one of `published`, `unlisted`, `archived`, `completed`, `draft`, `scheduled`, `all` | no | published by default; some statuses need an internal or Admin key. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `human-status?` (a string), `internal?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `jobs.get`

`GET /jobs/{id}` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `human-status?` (a string), `internal?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

### `candidates.list`

`GET /candidates` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[email]` | query | a string | no |  |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `first-name?` (a string), `last-name?` (a string), `email?` (a string), `phone?` (a string), `sourced?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `candidates.get`

`GET /candidates/{id}` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `first-name?` (a string), `last-name?` (a string), `email?` (a string), `phone?` (a string), `sourced?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

### `jobApplications.list`

`GET /job-applications` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[stage-type]` | query | a string | no | The current stage type: Inbox, In process or Hired. |
| `filter[updated-at][from]` | query | a string | no | Only those updated after this date. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `created-at?` (a string), `updated-at?` (a string), `changed-stage-at?` (a string), `rejected-at?` (a string), `sourced?` (a boolean))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `stages.list`

`GET /stages` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job]` | query | a string | no | Only the stages of this job. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `name?` (a string), `row-order?` (an integer), `legacy-stage-type-name?` (a string), `created-at?` (a string), `updated-at?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `users.list`

`GET /users` · [docs](https://docs.teamtailor.com/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `name?` (a string), `email?` (a string), `role?` (a string), `title?` (a string), `username?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.
