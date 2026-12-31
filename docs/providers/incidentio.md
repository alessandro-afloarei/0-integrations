# incident.io

Generated from [`src/catalogue/incidentio.ts`](../../src/catalogue/incidentio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.incident.io/api-reference/introduction>
- Import: `import { incidentio } from '0-integrations/catalogue/incidentio'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.incident.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An organization API key made for the app under Settings, then API keys, not a user API key (user credentials may not be shared), with the View data, Create incidents and Edit incidents permissions, and View all incident data for private incidents. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.incidents.list(…)`

`GET /v2/incidents` · [docs](<https://docs.incident.io/api-reference/incidents-v2/list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `page_size` | query | `integer` | no |

Yields `{ id: string; reference: string; name: string; incident_status: { id: string; name: string; category: string }; severity?: { id: string; name: string }; permalink?: string; created_at: string; updated_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.incidents.get(…)`

`GET /v2/incidents/{id}` · [docs](<https://docs.incident.io/api-reference/incidents-v2/show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ incident: { id: string; reference: string; name: string; incident_status: { id: string; name: string; category: string }; severity?: { id: string; name: string }; permalink?: string; created_at: string; updated_at: string } }` (or `null` on 404).

### `api.incidents.create(…)`

`POST /v2/incidents` · [docs](<https://docs.incident.io/api-reference/incidents-v2/create>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `idempotency_key` | body | `string` | yes |
| `visibility` | body | `string` (`public`, `private`) | yes |
| `name` | body | `string` | no |
| `summary` | body | `string` | no |
| `severity_id` | body | `string` | no |
| `incident_status_id` | body | `string` | no |

Returns `{ incident: { id: string; reference: string; name: string; incident_status: { id: string; name: string; category: string }; severity?: { id: string; name: string }; permalink?: string; created_at: string; updated_at: string } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency_key`.

### `api.incidents.update(…)`

`POST /v2/incidents/{id}/actions/edit` · [docs](<https://docs.incident.io/api-reference/incidents-v2/edit>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `notify_incident_channel` | body | `boolean` | yes |
| `incident` | body | `{ name?: string; summary?: string; severity_id?: string; incident_status_id?: string }` | yes |

Returns `{ incident: { id: string; reference: string; name: string; incident_status: { id: string; name: string; category: string }; severity?: { id: string; name: string }; permalink?: string; created_at: string; updated_at: string } }`.

### `api.severities.list(…)`

`GET /v1/severities` · [docs](<https://docs.incident.io/api-reference/severities-v1/list>)

Returns `{ severities: { id: string; name: string; rank: integer; created_at: string; updated_at: string }[] }`.
