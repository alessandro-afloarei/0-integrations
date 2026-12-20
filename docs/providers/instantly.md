# Instantly

Generated from [`src/catalogue/instantly.ts`](../../src/catalogue/instantly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.instantly.ai/getting-started/authorization>
- Import: `import { instantly } from '0-integrations/catalogue/instantly'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.instantly.ai/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An API v2 key, under Settings, then Integrations, then API Keys, with the workspaces:read, campaigns:read, leads:read, leads:create and leads:update scopes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developer.instantly.ai/api-reference/campaign/list-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100. |

Yields `{ id: string; name: string; status: number; timestamp_created: string; timestamp_updated: string }`.

Paged (`cursor`), read with `for await`.

### `api.leads.list(…)`

`POST /leads/list` · [docs](<https://developer.instantly.ai/api-reference/lead/list-leads>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign` | body | `string` | no |  |
| `limit` | body | `integer` | no | 1 to 100. |

Yields `{ id: string; email?: string; first_name?: string; last_name?: string; company_name?: string; campaign?: string; timestamp_created: string; timestamp_updated: string }`.

Paged (`cursor`), read with `for await`.

### `api.leads.get(…)`

`GET /leads/{id}` · [docs](<https://developer.instantly.ai/api-reference/lead/get-lead>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; company_name?: string; campaign?: string; timestamp_created: string; timestamp_updated: string }` (or `null` on 404).

### `api.leads.create(…)`

`POST /leads` · [docs](<https://developer.instantly.ai/api-reference/lead/create-lead>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `email` | body | `string` | no |
| `campaign` | body | `string` | no |
| `first_name` | body | `string` | no |
| `last_name` | body | `string` | no |
| `company_name` | body | `string` | no |
| `job_title` | body | `string` | no |
| `phone` | body | `string` | no |
| `website` | body | `string` | no |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; company_name?: string; campaign?: string; timestamp_created: string; timestamp_updated: string }`.

### `api.leads.update(…)`

`PATCH /leads/{id}` · [docs](<https://developer.instantly.ai/api-reference/lead/patch-lead>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `first_name` | body | `string` or `null` | no |
| `last_name` | body | `string` or `null` | no |
| `company_name` | body | `string` or `null` | no |
| `job_title` | body | `string` or `null` | no |
| `phone` | body | `string` or `null` | no |
| `website` | body | `string` or `null` | no |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; company_name?: string; campaign?: string; timestamp_created: string; timestamp_updated: string }`.
