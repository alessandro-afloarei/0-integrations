# Teamtailor

Generated from [`src/catalogue/teamtailor.ts`](../../src/catalogue/teamtailor.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.teamtailor.com/>
- Id: `teamtailor`, imported from `0-integrations/catalogue/teamtailor`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Token token={token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Region | the person | `api.teamtailor.com` | `api.teamtailor.com`, `api.na.teamtailor.com` | Where the account's data is stored: api.teamtailor.com for the EU stack, api.na.teamtailor.com for the NA stack. |
| `apiKey` | API key | the person, secret |  |  | From Settings \> Integrations \> API keys: an Admin key with read access (candidates, applications, stages and users need Admin). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | a string, one of `published`, `unlisted`, `archived`, `completed`, `draft`, `scheduled`, `all` | no | published by default; some statuses need an internal or Admin key. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `human-status?` (a string), `internal?` (a boolean), `created-at?` (a string), `updated-at?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.jobs.get(…)`

`GET /jobs/{id}` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `human-status?` (a string), `internal?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[email]` | query | a string | no |  |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `first-name?` (a string), `last-name?` (a string), `email?` (a string), `phone?` (a string), `sourced?` (a boolean), `created-at?` (a string), `updated-at?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `first-name?` (a string), `last-name?` (a string), `email?` (a string), `phone?` (a string), `sourced?` (a boolean), `created-at?` (a string), `updated-at?` (a string))).

### `api.jobApplications.list(…)`

`GET /job-applications` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[stage-type]` | query | a string | no | The current stage type: Inbox, In process or Hired. |
| `filter[updated-at][from]` | query | a string | no | Only those updated after this date. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `created-at?` (a string), `updated-at?` (a string), `changed-stage-at?` (a string), `rejected-at?` (a string), `sourced?` (a boolean)).

Paged (`nextUrl`), read with `for await`.

### `api.stages.list(…)`

`GET /stages` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job]` | query | a string | no | Only the stages of this job. |
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `row-order?` (an integer), `legacy-stage-type-name?` (a string), `created-at?` (a string), `updated-at?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 10 by default, 30 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `email?` (a string), `role?` (a string), `title?` (a string), `username?` (a string)).

Paged (`nextUrl`), read with `for await`.
