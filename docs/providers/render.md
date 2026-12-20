# Render

Generated from [`src/catalogue/render.ts`](../../src/catalogue/render.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api-docs.render.com/reference/authentication>
- Import: `import { render } from '0-integrations/catalogue/render'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.render.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Create it in Account Settings for the workspace the app works on, with Read on services and Run on deploys. Your member role caps what the key can do: a Viewer or Billing member cannot trigger deploys. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.deploys.list(…)`

`GET /services/{serviceId}/deploys` · [docs](<https://api-docs.render.com/reference/list-deploys>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `serviceId` | path | `string` | yes |
| `limit` | query | `integer` | no |

Yields `{ deploy?: { id: string; status?: string; commit?: { id?: string; message?: string }; createdAt?: string; updatedAt?: string }; cursor?: string }`.

Paged (`last`), read with `for await`.

### `api.deploys.get(…)`

`GET /services/{serviceId}/deploys/{deployId}` · [docs](<https://api-docs.render.com/reference/retrieve-deploy>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `serviceId` | path | `string` | yes |
| `deployId` | path | `string` | yes |

Returns `{ id: string; status?: string; commit?: { id?: string; message?: string }; createdAt?: string; updatedAt?: string }`.

### `api.deploys.create(…)`

`POST /services/{serviceId}/deploys` · [docs](<https://api-docs.render.com/reference/create-deploy>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `serviceId` | path | `string` | yes |
| `commitId` | body | `string` | no |

Returns provider response as-is (or `null` when empty).

### `api.services.list(…)`

`GET /services` · [docs](<https://api-docs.render.com/reference/list-services>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ service: { id: string; name: string; type: string; ownerId: string; suspended: string; dashboardUrl: string; createdAt: string; updatedAt: string }; cursor: string }`.

Paged (`last`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/render`.
