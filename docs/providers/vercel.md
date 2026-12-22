# Vercel

Generated from [`src/catalogue/vercel.ts`](../../src/catalogue/vercel.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://vercel.com/docs/rest-api#authentication>
- Import: `import { vercel } from '0-integrations/catalogue/vercel'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.vercel.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | Create it on the Account Tokens page with the Full Account scope: a project-scoped token cannot read your user, so sign-in fails. It expires on the date you choose when you create it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.deployments.list(…)`

`GET /v7/deployments` · [docs](<https://vercel.com/docs/rest-api/deployments/list-deployments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `projectId` | query | `string` | no |  |
| `limit` | query | `number` | no |  |
| `teamId` | query | `string` | no | The team to act on. By default, a request with a full-account token targets your default team. |

Yields `{ uid: string; name: string; readyState: string; projectId: string; url?: string; inspectorUrl?: string; createdAt: number }`.

Paged (`cursor`), read with `for await`.

### `api.deployments.get(…)`

`GET /v13/deployments/{idOrUrl}` · [docs](<https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idOrUrl` | path | `string` | yes |  |
| `teamId` | query | `string` | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns `{ id: string; readyState: string; name?: string; projectId?: string; url?: string; inspectorUrl?: string; createdAt?: number }`.

### `api.deployments.create(…)`

`POST /v13/deployments` · [docs](<https://vercel.com/docs/rest-api/deployments/create-a-new-deployment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `project` | body | `string` | no |  |
| `target` | body | `string` | no |  |
| `deploymentId` | body | `string` | no |  |
| `gitSource` | body | `unknown` | no |  |
| `teamId` | query | `string` | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns `{ id: string; readyState: string; name?: string; projectId?: string; url?: string; inspectorUrl?: string; createdAt?: number }`.

### `api.projects.list(…)`

`GET /v10/projects` · [docs](<https://vercel.com/docs/rest-api/projects/retrieve-a-list-of-projects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `string` | no |  |
| `teamId` | query | `string` | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns provider response as-is (or `null` when empty).

## Webhook

HMAC-SHA1 of the raw body (hex) in `x-vercel-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/vercel`.
