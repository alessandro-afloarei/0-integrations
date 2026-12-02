# incident.io

Generated from [`src/catalogue/incidentio.ts`](../../src/catalogue/incidentio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.incident.io/api-reference/introduction>
- Id: `incidentio`, imported from `0-integrations/catalogue/incidentio`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.incident.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An organization API key made for the app under Settings, then API keys, not a user API key (user credentials may not be shared), with the View data, Create incidents and Edit incidents permissions, and View all incident data for private incidents. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.incidents.list(…)`

`GET /v2/incidents` · [docs](<https://docs.incident.io/api-reference/incidents-v2/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.incidents.get(…)`

`GET /v2/incidents/{id}` · [docs](<https://docs.incident.io/api-reference/incidents-v2/show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)), or `null` when it is not found.

### `api.incidents.create(…)`

`POST /v2/incidents` · [docs](<https://docs.incident.io/api-reference/incidents-v2/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idempotency_key` | body | a string | yes |  |
| `visibility` | body | a string, one of `public`, `private` | yes |  |
| `name` | body | a string | no |  |
| `summary` | body | a string | no |  |
| `severity_id` | body | a string | no |  |
| `incident_status_id` | body | a string | no |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)).

### `api.incidents.update(…)`

`POST /v2/incidents/{id}/actions/edit` · [docs](<https://docs.incident.io/api-reference/incidents-v2/edit>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `notify_incident_channel` | body | a boolean | yes |  |
| `incident` | body | an object with `name?` (a string), `summary?` (a string), `severity_id?` (a string), `incident_status_id?` (a string) | yes |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)).

### `api.severities.list(…)`

`GET /v1/severities` · [docs](<https://docs.incident.io/api-reference/severities-v1/list>)

Returns an object with `severities` (a list, each an object with `id` (a string), `name` (a string), `rank` (an integer), `created_at` (a string), `updated_at` (a string)).
