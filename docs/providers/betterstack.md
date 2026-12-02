# Better Stack

Generated from [`src/catalogue/betterstack.ts`](../../src/catalogue/betterstack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `betterstack`, imported from `0-integrations/catalogue/betterstack`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://betterstack.com/docs/uptime/api/getting-started-with-uptime-api/
- Base URL: `https://incidents.betterstack.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Incidents API token | the person, secret |  |  | A team-based token, labeled Incidents, made under API tokens, then Team-based tokens: a global token would need a team named on each call. |

```ts
import { betterstack } from '0-integrations/catalogue/betterstack';

// In integrations({ ... }):
entries: [betterstack],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/betterstack.
const api = await app.open(betterstack, connectionId, owner);
const answer = await api?.incidents.list();
```

## Operations

A key ending in `?` may be missing or null.

### `incidents.list`

`GET /v5/incidents` · [docs](https://betterstack.com/docs/uptime/api/list-all-incidents/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `monitor_id` | query | an integer | no |  |
| `per_page` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `incidents.get`

`GET /v5/incidents/{incident_id}` · [docs](https://betterstack.com/docs/uptime/api/list-a-single-incident/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `incident_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `incidents.create`

`POST /v5/incidents` · [docs](https://betterstack.com/docs/uptime/api/create-a-new-incident/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requester_email` | body | a string | yes |  |
| `summary` | body | a string | yes |  |
| `name` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `incidents.update`

`PATCH /v5/incidents/{incident_id}` · [docs](https://betterstack.com/docs/uptime/api/update-an-existing-incident/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `incident_id` | path | a string | yes |  |
| `metadata` | body | any JSON value | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `monitors.list`

`GET /v2/monitors` · [docs](https://betterstack.com/docs/uptime/api/list-all-existing-monitors/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `pronounceable_name?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.
