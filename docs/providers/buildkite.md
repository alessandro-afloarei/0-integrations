# Buildkite

Generated from [`src/catalogue/buildkite.ts`](../../src/catalogue/buildkite.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://buildkite.com/docs/apis/rest-api#authentication>
- Import: `import { buildkite } from '0-integrations/catalogue/buildkite'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buildkite.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | API access token | the user, secret | Give it the read\_user, read\_builds, write\_builds and read\_pipelines scopes, and a Token Expiry: it defaults to seven days. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.builds.list(…)`

`GET /organizations/{org}/pipelines/{pipeline}/builds` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#list-builds-for-a-pipeline>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `org` | path | `string` | yes |
| `pipeline` | path | `string` | yes |
| `per_page` | query | `integer` | no |

Yields `{ id: string; number?: integer; state?: string; message?: string; web_url?: string; created_at?: string; pipeline?: { id?: string } }`.

Paged (`linkHeader`), read with `for await`.

### `api.builds.get(…)`

`GET /organizations/{org}/pipelines/{pipeline}/builds/{number}` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#get-a-build>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `org` | path | `string` | yes |
| `pipeline` | path | `string` | yes |
| `number` | path | `integer` | yes |

Returns `{ id: string; number?: integer; state?: string; message?: string; web_url?: string; created_at?: string; pipeline?: { id?: string } }`.

### `api.builds.create(…)`

`POST /organizations/{org}/pipelines/{pipeline}/builds` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#create-a-build>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `org` | path | `string` | yes |
| `pipeline` | path | `string` | yes |
| `commit` | body | `string` | yes |
| `branch` | body | `string` | yes |
| `message` | body | `string` | no |

Returns `{ id: string; number?: integer; state?: string; message?: string; web_url?: string; created_at?: string; pipeline?: { id?: string } }`.

### `api.pipelines.list(…)`

`GET /organizations/{org}/pipelines` · [docs](<https://buildkite.com/docs/apis/rest-api/pipelines#list-pipelines>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `org` | path | `string` | yes |
| `per_page` | query | `integer` | no |

Yields `{ id: string; name?: string; slug?: string; web_url?: string; created_at?: string }`.

Paged (`linkHeader`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-buildkite-signature`, any `signature` piece.
Timestamp in `timestamp` piece (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/buildkite`.
