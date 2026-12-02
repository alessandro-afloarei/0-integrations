# Workable

Generated from [`src/catalogue/workable.ts`](../../src/catalogue/workable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://workable.readme.io/reference/generate-an-access-token>
- Id: `workable`, imported from `0-integrations/catalogue/workable`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.workable.com/spi/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Account subdomain | the person |  |  | Your account's subdomain, from the company profile settings: the part before .workable.com. |
| `accessToken` | API access token | the person, secret |  |  | From Integrations, Generate new token, with r\_jobs, r\_candidates and w\_candidates. r\_employees, which reads confidential employee data, is not needed. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://workable.readme.io/reference/jobs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `draft`, `published`, `archived`, `closed` | no |  |
| `limit` | query | an integer | no | Per page; 50 by default where stated. |
| `since_id` | query | a string | no | Records with an id greater than or equal to this one. |

Returns an object with `jobs` (a list, each an object with `id` (a string), `title?` (a string), `full_title?` (a string), `shortcode?` (a string), `state?` (a string), `department?` (a string), `url?` (a string), `created_at?` (a string)), `paging?` (an object with `next?` (a string)).

### `api.jobs.get(…)`

`GET /jobs/{shortcode}` · [docs](<https://workable.readme.io/reference/jobsshortcode>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shortcode` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `full_title?` (a string), `shortcode?` (a string), `state?` (a string), `department?` (a string), `url?` (a string), `created_at?` (a string), or `null` when it is not found.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://workable.readme.io/reference/job-candidates-index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shortcode` | query | a string | no | A job's shortcode. |
| `stage` | query | a string | no | A stage slug, from stages.list. |
| `email` | query | a string | no |  |
| `limit` | query | an integer | no | Per page; 50 by default where stated. |
| `since_id` | query | a string | no | Records with an id greater than or equal to this one. |

Returns an object with `candidates` (a list, each an object with `id` (a string), `name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `stage?` (a string), `job?` (an object with `shortcode?` (a string), `title?` (a string)), `updated_at?` (a string)), `paging?` (an object with `next?` (a string)).

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://workable.readme.io/reference/job-candidates-show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `candidate` (an object with `id` (a string), `name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `stage?` (a string), `job?` (an object with `shortcode?` (a string), `title?` (a string)), `updated_at?` (a string)), or `null` when it is not found.

### `api.candidates.create(…)`

`POST /jobs/{shortcode}/candidates` · [docs](<https://workable.readme.io/reference/job-candidates-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shortcode` | path | a string | yes |  |
| `sourced` | body | `true` | yes |  |
| `candidate` | body | an object with `name?` (a string), `firstname?` (a string), `lastname?` (a string), `email` (a string), `headline?` (a string), `summary?` (a string), `tags?` (a list, each a string) | yes |  |

Give every argument of at least one set: `candidate.name`; or `candidate.firstname` and `candidate.lastname`.

Returns an object with `candidate` (an object with `id` (a string), `name?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `stage?` (a string), `job?` (an object with `shortcode?` (a string), `title?` (a string)), `updated_at?` (a string)).

### `api.stages.list(…)`

`GET /stages` · [docs](<https://workable.readme.io/reference/stages>)

Returns an object with `stages` (a list, each an object with `slug` (a string), `name?` (a string), `kind?` (a string), `position?` (an integer)).

### `api.members.list(…)`

`GET /members` · [docs](<https://workable.readme.io/reference/members>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `role` | query | a string, one of `simple`, `admin`, `reviewer` | no |  |
| `status` | query | a string, one of `active`, `inactive`, `all` | no | active by default. |
| `limit` | query | an integer | no | Per page; 50 by default where stated. |
| `since_id` | query | a string | no | Records with an id greater than or equal to this one. |

Returns an object with `members` (a list, each an object with `id` (a string), `name?` (a string), `headline?` (a string), `email?` (a string), `role?` (a string), `active?` (a boolean)), `paging?` (an object with `next?` (a string)).
