# CircleCI

Generated from [`src/catalogue/circleci.ts`](../../src/catalogue/circleci.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://circleci.com/docs/api/v3/conventions.md>
- Import: `import { circleci } from '0-integrations/catalogue/circleci'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://circleci.com/api/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal API token | the user, secret | Create it under User Settings, then Personal API Tokens: it has your full read and write permissions and expires on the date you set, at most a year ahead. In an organization that uses SSO, select the organization in the token's SSO column, or it reaches none of its resources. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.runs.list(…)`

`GET /runs` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `filter[project_id]` | query | `string` | yes |
| `page[limit]` | query | `integer` | no |

Yields `{ id: string; attributes?: { number?: integer; phase?: string; current_outcome?: string; created_at?: string }; references?: { project?: { id?: string }; pipeline?: { id?: string } } }`.

Paged (`cursor`), read with `for await`.

### `api.runs.get(…)`

`GET /runs/{id}` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes?: { number?: integer; phase?: string; current_outcome?: string; created_at?: string }; references?: { project?: { id?: string }; pipeline?: { id?: string } } } }`.

### `api.runs.create(…)`

`POST /runs` · [docs](<https://circleci.com/docs/api/v3/runs.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `data` | body | `{ attributes: { checkout?: { branch?: string; tag?: string }; config?: { branch?: string; tag?: string }; parameters?: unknown }; references: { pipeline: { id: string } } }` | yes |

Returns `{ data: { id: string; attributes?: { number?: integer; phase?: string; current_outcome?: string; created_at?: string }; references?: { project?: { id?: string }; pipeline?: { id?: string } } } }`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://circleci.com/docs/api/v3/projects.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `filter[org_id]` | query | `string` | yes |
| `page[limit]` | query | `integer` | no |

Yields `{ id: string; attributes?: { name?: string }; references?: { org?: { id?: string } } }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `circleci-signature`, any `v1` piece.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/circleci`.
