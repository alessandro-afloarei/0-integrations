# Better Stack

Generated from [`src/catalogue/betterstack.ts`](../../src/catalogue/betterstack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://betterstack.com/docs/uptime/api/getting-started-with-uptime-api/>
- Id: `betterstack`, imported from `0-integrations/catalogue/betterstack`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://incidents.betterstack.com/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Incidents API token | the person, secret |  |  | A team-based token, labeled Incidents, made under API tokens, then Team-based tokens: a global token would need a team named on each call. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.incidents.list(…)`

`GET /v5/incidents` · [docs](<https://betterstack.com/docs/uptime/api/list-all-incidents/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `monitor_id` | query | an integer | no |  |
| `per_page` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.incidents.get(…)`

`GET /v5/incidents/{incident_id}` · [docs](<https://betterstack.com/docs/uptime/api/list-a-single-incident/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `incident_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `api.incidents.create(…)`

`POST /v5/incidents` · [docs](<https://betterstack.com/docs/uptime/api/create-a-new-incident/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `requester_email` | body | a string | yes |  |
| `summary` | body | a string | yes |  |
| `name` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `api.incidents.update(…)`

`PATCH /v5/incidents/{incident_id}` · [docs](<https://betterstack.com/docs/uptime/api/update-an-existing-incident/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `incident_id` | path | a string | yes |  |
| `metadata` | body | any JSON value | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `status?` (a string), `started_at?` (a string), `resolved_at?` (a string))).

### `api.monitors.list(…)`

`GET /v2/monitors` · [docs](<https://betterstack.com/docs/uptime/api/list-all-existing-monitors/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `attributes?` (an object with `pronounceable_name?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`), read with `for await`.
