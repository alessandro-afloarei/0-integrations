# Teamtailor

Generated from [`src/catalogue/teamtailor.ts`](../../src/catalogue/teamtailor.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.teamtailor.com/>
- Import: `import { teamtailor } from '0-integrations/catalogue/teamtailor'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Token token={token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Region | the user | `api.teamtailor.com` | `api.teamtailor.com`, `api.na.teamtailor.com` | Where the account's data is stored: api.teamtailor.com for the EU stack, api.na.teamtailor.com for the NA stack. |
| `apiKey` | API key | the user, secret |  |  | From Settings \> Integrations \> API keys: an Admin key with read access (candidates, applications, stages and users need Admin). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | `string` (`published`, `unlisted`, `archived`, `completed`, `draft`, `scheduled`, `all`) | no | published by default; some statuses need an internal or Admin key. |
| `page[size]` | query | `integer` | no | 10 by default, 30 at most. |

Yields `{ id: string; attributes?: { title?: string; status?: string; "human-status"?: string; internal?: boolean; "created-at"?: string; "updated-at"?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.jobs.get(…)`

`GET /jobs/{id}` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { title?: string; status?: string; "human-status"?: string; internal?: boolean; "created-at"?: string; "updated-at"?: string } } }`.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[email]` | query | `string` | no |  |
| `page[size]` | query | `integer` | no | 10 by default, 30 at most. |

Yields `{ id: string; attributes?: { "first-name"?: string; "last-name"?: string; email?: string; phone?: string; sourced?: boolean; "created-at"?: string; "updated-at"?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { "first-name"?: string; "last-name"?: string; email?: string; phone?: string; sourced?: boolean; "created-at"?: string; "updated-at"?: string } } }`.

### `api.jobApplications.list(…)`

`GET /job-applications` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[stage-type]` | query | `string` | no | The current stage type: Inbox, In process or Hired. |
| `filter[updated-at][from]` | query | `string` | no | Only those updated after this date. |
| `page[size]` | query | `integer` | no | 10 by default, 30 at most. |

Yields `{ id: string; attributes?: { "created-at"?: string; "updated-at"?: string; "changed-stage-at"?: string; "rejected-at"?: string; sourced?: boolean } }`.

Paged (`nextUrl`), read with `for await`.

### `api.stages.list(…)`

`GET /stages` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job]` | query | `string` | no | Only the stages of this job. |
| `page[size]` | query | `integer` | no | 10 by default, 30 at most. |

Yields `{ id: string; attributes?: { name?: string; "row-order"?: integer; "legacy-stage-type-name"?: string; "created-at"?: string; "updated-at"?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.teamtailor.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | 10 by default, 30 at most. |

Yields `{ id: string; attributes?: { name?: string; email?: string; role?: string; title?: string; username?: string } }`.

Paged (`nextUrl`), read with `for await`.
