# Honeybadger

Generated from [`src/catalogue/honeybadger.ts`](../../src/catalogue/honeybadger.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.honeybadger.io/api/v3/authentication/>
- Import: `import { honeybadger } from '0-integrations/catalogue/honeybadger'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `app.honeybadger.io` | `app.honeybadger.io`, `eu-app.honeybadger.io` | Where the account is hosted: the US (app.honeybadger.io) or the EU (eu-app.honeybadger.io). |
| `apiToken` | API token | the user, secret |  |  | A user (hbu\_) or account (hba\_) API token, not the API v2 personal auth token, with the faults:read, faults:write and projects:read scopes: each scope is checked on its own. A token can be limited to some projects and can expire. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.faults.list(…)`

`GET /projects/{project_id}/faults` · [docs](<https://docs.honeybadger.io/api/v3/faults/list-faults/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | path | `string` | yes |
| `per_page` | query | `integer` | no |

Yields `{ id: string; project_id: string; message: string; resolved?: boolean; ignored?: boolean; created_at: string; last_notice_at?: string; links: { web: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.faults.get(…)`

`GET /projects/{project_id}/faults/{fault_id}` · [docs](<https://docs.honeybadger.io/api/v3/faults/get-fault/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | path | `string` | yes |
| `fault_id` | path | `string` | yes |

Returns `{ data: { id: string; project_id: string; message: string; resolved?: boolean; ignored?: boolean; created_at: string; last_notice_at?: string; links: { web: string } } }` (or `null` on 404).

### `api.faults.update(…)`

`PATCH /projects/{project_id}/faults/{fault_id}` · [docs](<https://docs.honeybadger.io/api/v3/faults/update-fault/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `project_id` | path | `string` | yes |
| `fault_id` | path | `string` | yes |
| `resolved` | body | `boolean` | no |
| `ignored` | body | `boolean` | no |

Returns `{ data: { id: string; project_id: string; message: string; resolved?: boolean; ignored?: boolean; created_at: string; last_notice_at?: string; links: { web: string } } }`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://docs.honeybadger.io/api/v3/projects/list-projects/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `per_page` | query | `integer` | no |

Yields `{ id: string; account_id: string; name: string; created_at: string; links: { web: string } }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

Header `honeybadger-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/honeybadger`.
