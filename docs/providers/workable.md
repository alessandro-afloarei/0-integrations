# Workable

Generated from [`src/catalogue/workable.ts`](../../src/catalogue/workable.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://workable.readme.io/reference/generate-an-access-token>
- Import: `import { workable } from '0-integrations/catalogue/workable'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.workable.com/spi/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Account subdomain | the user | Your account's subdomain, from the company profile settings: the part before .workable.com. |
| `accessToken` | API access token | the user, secret | From Integrations, Generate new token, with r\_jobs, r\_candidates and w\_candidates. r\_employees, which reads confidential employee data, is not needed. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://workable.readme.io/reference/jobs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | `string` (`draft`, `published`, `archived`, `closed`) | no |  |
| `limit` | query | `integer` | no | Per page; 50 by default where stated. |
| `since_id` | query | `string` | no | Records with an id greater than or equal to this one. |

Returns `{ jobs: { id: string; title?: string; full_title?: string; shortcode?: string; state?: string; department?: string; url?: string; created_at?: string }[]; paging?: { next?: string } }`.

### `api.jobs.get(…)`

`GET /jobs/{shortcode}` · [docs](<https://workable.readme.io/reference/jobsshortcode>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `shortcode` | path | `string` | yes |

Returns `{ id: string; title?: string; full_title?: string; shortcode?: string; state?: string; department?: string; url?: string; created_at?: string }` (or `null` on 404).

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://workable.readme.io/reference/job-candidates-index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shortcode` | query | `string` | no | A job's shortcode. |
| `stage` | query | `string` | no | A stage slug, from stages.list. |
| `email` | query | `string` | no |  |
| `limit` | query | `integer` | no | Per page; 50 by default where stated. |
| `since_id` | query | `string` | no | Records with an id greater than or equal to this one. |

Returns `{ candidates: { id: string; name?: string; firstname?: string; lastname?: string; email?: string; stage?: string; job?: { shortcode?: string; title?: string }; updated_at?: string }[]; paging?: { next?: string } }`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://workable.readme.io/reference/job-candidates-show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ candidate: { id: string; name?: string; firstname?: string; lastname?: string; email?: string; stage?: string; job?: { shortcode?: string; title?: string }; updated_at?: string } }` (or `null` on 404).

### `api.candidates.create(…)`

`POST /jobs/{shortcode}/candidates` · [docs](<https://workable.readme.io/reference/job-candidates-create>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `shortcode` | path | `string` | yes |
| `sourced` | body | `true` | yes |
| `candidate` | body | `{ name?: string; firstname?: string; lastname?: string; email: string; headline?: string; summary?: string; tags?: string[] }` | yes |

Require at least one set: `candidate.name`; or `candidate.firstname` and `candidate.lastname`.

Returns `{ candidate: { id: string; name?: string; firstname?: string; lastname?: string; email?: string; stage?: string; job?: { shortcode?: string; title?: string }; updated_at?: string } }`.

### `api.stages.list(…)`

`GET /stages` · [docs](<https://workable.readme.io/reference/stages>)

Returns `{ stages: { slug: string; name?: string; kind?: string; position?: integer }[] }`.

### `api.members.list(…)`

`GET /members` · [docs](<https://workable.readme.io/reference/members>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `role` | query | `string` (`simple`, `admin`, `reviewer`) | no |  |
| `status` | query | `string` (`active`, `inactive`, `all`) | no | active by default. |
| `limit` | query | `integer` | no | Per page; 50 by default where stated. |
| `since_id` | query | `string` | no | Records with an id greater than or equal to this one. |

Returns `{ members: { id: string; name?: string; headline?: string; email?: string; role?: string; active?: boolean }[]; paging?: { next?: string } }`.
