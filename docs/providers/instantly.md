# Instantly

Generated from [`src/catalogue/instantly.ts`](../../src/catalogue/instantly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.instantly.ai/getting-started/authorization>
- Id: `instantly`, imported from `0-integrations/catalogue/instantly`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.instantly.ai/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API v2 key, under Settings, then Integrations, then API Keys, with the workspaces:read, campaigns:read, leads:read, leads:create and leads:update scopes. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developer.instantly.ai/api-reference/campaign/list-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `name` (a string), `status` (a number), `timestamp_created` (a string), `timestamp_updated` (a string).

Paged (`cursor`), read with `for await`.

### `api.leads.list(…)`

`POST /leads/list` · [docs](<https://developer.instantly.ai/api-reference/lead/list-leads>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign` | body | a string | no |  |
| `limit` | body | an integer | no | 1 to 100. |

Yields each record: an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string).

Paged (`cursor`), read with `for await`.

### `api.leads.get(…)`

`GET /leads/{id}` · [docs](<https://developer.instantly.ai/api-reference/lead/get-lead>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string), or `null` when it is not found.

### `api.leads.create(…)`

`POST /leads` · [docs](<https://developer.instantly.ai/api-reference/lead/create-lead>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `campaign` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `company_name` | body | a string | no |  |
| `job_title` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `website` | body | a string | no |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string).

### `api.leads.update(…)`

`PATCH /leads/{id}` · [docs](<https://developer.instantly.ai/api-reference/lead/patch-lead>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `first_name` | body | a string, or null | no |  |
| `last_name` | body | a string, or null | no |  |
| `company_name` | body | a string, or null | no |  |
| `job_title` | body | a string, or null | no |  |
| `phone` | body | a string, or null | no |  |
| `website` | body | a string, or null | no |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string).
