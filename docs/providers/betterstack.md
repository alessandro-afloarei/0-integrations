# Better Stack

Generated from [`src/catalogue/betterstack.ts`](../../src/catalogue/betterstack.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://betterstack.com/docs/uptime/api/getting-started-with-uptime-api/>
- Import: `import { betterstack } from '0-integrations/catalogue/betterstack'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://incidents.betterstack.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Incidents API token | the user, secret | A team-based token, labeled Incidents, made under API tokens, then Team-based tokens: a global token would need a team named on each call. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.incidents.list(…)`

`GET /v5/incidents` · [docs](<https://betterstack.com/docs/uptime/api/list-all-incidents/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `monitor_id` | query | `integer` | no |
| `per_page` | query | `integer` | no |

Yields `{ id: string; attributes?: { name?: string; status?: string; started_at?: string; resolved_at?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.incidents.get(…)`

`GET /v5/incidents/{incident_id}` · [docs](<https://betterstack.com/docs/uptime/api/list-a-single-incident/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `incident_id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { name?: string; status?: string; started_at?: string; resolved_at?: string } } }`.

### `api.incidents.create(…)`

`POST /v5/incidents` · [docs](<https://betterstack.com/docs/uptime/api/create-a-new-incident/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `requester_email` | body | `string` | yes |
| `summary` | body | `string` | yes |
| `name` | body | `string` | no |

Returns `{ data: { id: string; attributes?: { name?: string; status?: string; started_at?: string; resolved_at?: string } } }`.

### `api.incidents.update(…)`

`PATCH /v5/incidents/{incident_id}` · [docs](<https://betterstack.com/docs/uptime/api/update-an-existing-incident/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `incident_id` | path | `string` | yes |
| `metadata` | body | `unknown` | yes |

Returns `{ data: { id: string; attributes?: { name?: string; status?: string; started_at?: string; resolved_at?: string } } }`.

### `api.monitors.list(…)`

`GET /v2/monitors` · [docs](<https://betterstack.com/docs/uptime/api/list-all-existing-monitors/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `per_page` | query | `integer` | no |

Yields `{ id: string; attributes?: { pronounceable_name?: string; status?: string; created_at?: string; updated_at?: string } }`.

Paged (`nextUrl`), read with `for await`.
