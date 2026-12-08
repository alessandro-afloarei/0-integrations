# CircleCI

Generated from [`src/catalogue/circleci.ts`](../../src/catalogue/circleci.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://circleci.com/docs/api/v3/conventions.md>
- Id: `circleci`, imported from `0-integrations/catalogue/circleci`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://circleci.com/api/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | Create it under User Settings, then Personal API Tokens: it has your full read and write permissions and expires on the date you set, at most a year ahead. In an organization that uses SSO, select the organization in the token's SSO column, or it reaches none of its resources. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.runs.list(…)`

`GET /runs` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[project_id]` | query | a string | yes |  |
| `page[limit]` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `attributes?` (an object with `number?` (an integer), `phase?` (a string), `current_outcome?` (a string), `created_at?` (a string)), `references?` (an object with `project?` (an object with `id?` (a string)), `pipeline?` (an object with `id?` (a string))).

Paged (`cursor`), read with `for await`.

### `api.runs.get(…)`

`GET /runs/{id}` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `number?` (an integer), `phase?` (a string), `current_outcome?` (a string), `created_at?` (a string)), `references?` (an object with `project?` (an object with `id?` (a string)), `pipeline?` (an object with `id?` (a string)))).

### `api.runs.create(…)`

`POST /runs` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `attributes` (an object with `checkout?` (an object with `branch?` (a string), `tag?` (a string)), `config?` (an object with `branch?` (a string), `tag?` (a string)), `parameters?` (any JSON value)), `references` (an object with `pipeline` (an object with `id` (a string))) | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `number?` (an integer), `phase?` (a string), `current_outcome?` (a string), `created_at?` (a string)), `references?` (an object with `project?` (an object with `id?` (a string)), `pipeline?` (an object with `id?` (a string)))).

### `api.projects.list(…)`

`GET /projects` · [docs](<https://circleci.com/docs/api/v3/projects.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[org_id]` | query | a string | yes |  |
| `page[limit]` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string)), `references?` (an object with `org?` (an object with `id?` (a string))).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `circleci-signature` header, any of its `v1` pieces.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/circleci`.
