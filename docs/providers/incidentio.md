# incident.io

Generated from [`src/catalogue/incidentio.ts`](../../src/catalogue/incidentio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `incidentio`, imported from `0-integrations/catalogue/incidentio`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.incident.io/api-reference/introduction
- Base URL: `https://api.incident.io`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An organization API key made for the app under Settings, then API keys, not a user API key (user credentials may not be shared), with the View data, Create incidents and Edit incidents permissions, and View all incident data for private incidents. |

```ts
import { incidentio } from '0-integrations/catalogue/incidentio';

// In integrations({ ... }):
entries: [incidentio],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/incidentio.
const api = await app.open(incidentio, connectionId, owner);
const answer = await api?.incidents.list();
```

## Operations

A key ending in `?` may be missing or null.

### `incidents.list`

`GET /v2/incidents` · [docs](https://docs.incident.io/api-reference/incidents-v2/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no |  |

Returns an object with `incidents` (a list, each an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`cursor`): a walk reads the records at `incidents`.

### `incidents.get`

`GET /v2/incidents/{id}` · [docs](https://docs.incident.io/api-reference/incidents-v2/show)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)), or null when it is not found.

### `incidents.create`

`POST /v2/incidents` · [docs](https://docs.incident.io/api-reference/incidents-v2/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idempotency_key` | body | a string | yes |  |
| `visibility` | body | a string, one of `public`, `private` | yes |  |
| `name` | body | a string | no |  |
| `summary` | body | a string | no |  |
| `severity_id` | body | a string | no |  |
| `incident_status_id` | body | a string | no |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)).

### `incidents.update`

`POST /v2/incidents/{id}/actions/edit` · [docs](https://docs.incident.io/api-reference/incidents-v2/edit)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `notify_incident_channel` | body | a boolean | yes |  |
| `incident` | body | an object with `name?` (a string), `summary?` (a string), `severity_id?` (a string), `incident_status_id?` (a string) | yes |  |

Returns an object with `incident` (an object with `id` (a string), `reference` (a string), `name` (a string), `incident_status` (an object with `id` (a string), `name` (a string), `category` (a string)), `severity?` (an object with `id` (a string), `name` (a string)), `permalink?` (a string), `created_at` (a string), `updated_at` (a string)).

### `severities.list`

`GET /v1/severities` · [docs](https://docs.incident.io/api-reference/severities-v1/list)

Returns an object with `severities` (a list, each an object with `id` (a string), `name` (a string), `rank` (an integer), `created_at` (a string), `updated_at` (a string)).
